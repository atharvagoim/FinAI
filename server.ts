import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { db } from './server/db';
import { AIService } from './server/ai';

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'finai-secret-key-1532152';

// --- Simple Custom Cryptographic Token Handler (Zero dependencies, matches JWT behavior) ---
function createToken(userId: string): string {
  const expiry = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days expiry
  const payload = `${userId}.${expiry}`;
  const hmac = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('hex');
  return `${payload}.${hmac}`;
}

function verifyToken(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [userId, expiry, signature] = parts;
    
    // Check expiry
    if (Date.now() > parseInt(expiry, 10)) return null;

    // Verify signature
    const payload = `${userId}.${expiry}`;
    const expectedSignature = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('hex');
    if (signature !== expectedSignature) return null;

    return userId;
  } catch (err) {
    return null;
  }
}

// Authentication Middleware
const authenticateUser = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authorization header is missing or invalid' });
    return;
  }

  const token = authHeader.split(' ')[1];
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Session expired or authentication failed' });
    return;
  }

  // Attach userId to request object
  (req as any).userId = userId;
  next();
};

async function startServer() {
  const app = express();

  // Allow larger payload sizes for base64 OCR receipts
  app.use(express.json({ limit: '10mb' }));

  // --- API Endpoints ---

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Signup
  app.post('/api/auth/signup', (req, res) => {
    try {
      const { name, email, password, monthlyIncome, savingsGoal } = req.body;

      if (!name || !email || !password) {
        res.status(400).json({ error: 'Name, email, and password are required' });
        return;
      }

      const existingUser = db.findUserByEmail(email);
      if (existingUser) {
        res.status(400).json({ error: 'Email already registered' });
        return;
      }

      // Password hashing
      const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
      
      const newUser = db.createUser({
        name,
        email,
        passwordHash,
        monthlyIncome: Number(monthlyIncome) || 50000,
        savingsGoal: Number(savingsGoal) || 15000
      });

      const token = createToken(newUser.id);
      res.json({
        token,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          monthlyIncome: newUser.monthlyIncome,
          savingsGoal: newUser.savingsGoal
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Login
  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required' });
        return;
      }

      const user = db.findUserByEmail(email);
      if (!user) {
        res.status(400).json({ error: 'Invalid email or password' });
        return;
      }

      const hash = crypto.createHash('sha256').update(password).digest('hex');
      if (hash !== user.passwordHash) {
        res.status(400).json({ error: 'Invalid email or password' });
        return;
      }

      const token = createToken(user.id);
      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          monthlyIncome: user.monthlyIncome,
          savingsGoal: user.savingsGoal
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // User Profile
  app.get('/api/user/profile', authenticateUser, (req, res) => {
    const userId = (req as any).userId;
    const user = db.findUserById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      monthlyIncome: user.monthlyIncome,
      savingsGoal: user.savingsGoal,
      customCategories: user.customCategories || [],
      savingsGoals: user.savingsGoals || [],
      incomeLogs: user.incomeLogs || []
    });
  });

  app.put('/api/user/profile', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const { name, monthlyIncome, savingsGoal, customCategories } = req.body;

      const updated = db.updateUser(userId, {
        name,
        monthlyIncome: monthlyIncome !== undefined ? Number(monthlyIncome) : undefined,
        savingsGoal: savingsGoal !== undefined ? Number(savingsGoal) : undefined,
        customCategories: customCategories !== undefined ? customCategories : undefined
      });

      if (!updated) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({
        id: updated.id,
        name: updated.name,
        email: updated.email,
        monthlyIncome: updated.monthlyIncome,
        savingsGoal: updated.savingsGoal,
        customCategories: updated.customCategories || [],
        savingsGoals: updated.savingsGoals || [],
        incomeLogs: updated.incomeLogs || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Flexible Income Management & Adding Money Any Time ---
  app.post('/api/user/income', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const { amount, note, date } = req.body;

      if (!amount) {
        res.status(400).json({ error: 'Amount is required' });
        return;
      }

      const user = db.findUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const logs = user.incomeLogs || [];
      const newLog = {
        id: crypto.randomUUID(),
        amount: Number(amount),
        note: note || 'Dynamic Deposit',
        date: date || new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString()
      };

      logs.push(newLog);

      // Increment active monthly income with this top-up amount
      const nextIncome = user.monthlyIncome + Number(amount);

      const updated = db.updateUser(userId, {
        monthlyIncome: nextIncome,
        incomeLogs: logs
      });

      res.json({
        id: updated?.id,
        name: updated?.name,
        email: updated?.email,
        monthlyIncome: updated?.monthlyIncome,
        savingsGoal: updated?.savingsGoal,
        customCategories: updated?.customCategories || [],
        savingsGoals: updated?.savingsGoals || [],
        incomeLogs: updated?.incomeLogs || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Dynamic Savings Goals Categories & Individual Saving Trackers ---
  app.post('/api/user/savings-goals', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const { name, targetAmount, currentAmount, category } = req.body;

      if (!name || targetAmount === undefined) {
        res.status(400).json({ error: 'Name and targetAmount are required' });
        return;
      }

      const user = db.findUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const goals = user.savingsGoals || [];
      const newGoal = {
        id: crypto.randomUUID(),
        name,
        targetAmount: Number(targetAmount),
        currentAmount: Number(currentAmount) || 0,
        category: category || 'Savings Category'
      };

      goals.push(newGoal);

      const updated = db.updateUser(userId, {
        savingsGoals: goals
      });

      res.json({
        id: updated?.id,
        name: updated?.name,
        email: updated?.email,
        monthlyIncome: updated?.monthlyIncome,
        savingsGoal: updated?.savingsGoal,
        customCategories: updated?.customCategories || [],
        savingsGoals: updated?.savingsGoals || [],
        incomeLogs: updated?.incomeLogs || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/user/savings-goals/:id', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const goalId = req.params.id;
      const { currentAmount, targetAmount, name, category } = req.body;

      const user = db.findUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const goals = user.savingsGoals || [];
      const index = goals.findIndex(g => g.id === goalId);
      if (index === -1) {
        res.status(404).json({ error: 'Goal target not found' });
        return;
      }

      if (currentAmount !== undefined) goals[index].currentAmount = Number(currentAmount);
      if (targetAmount !== undefined) goals[index].targetAmount = Number(targetAmount);
      if (name !== undefined) goals[index].name = name;
      if (category !== undefined) goals[index].category = category;

      const updated = db.updateUser(userId, {
        savingsGoals: goals
      });

      res.json({
        id: updated?.id,
        name: updated?.name,
        email: updated?.email,
        monthlyIncome: updated?.monthlyIncome,
        savingsGoal: updated?.savingsGoal,
        customCategories: updated?.customCategories || [],
        savingsGoals: updated?.savingsGoals || [],
        incomeLogs: updated?.incomeLogs || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/user/savings-goals/:id', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const goalId = req.params.id;

      const user = db.findUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      let goals = user.savingsGoals || [];
      goals = goals.filter(g => g.id !== goalId);

      const updated = db.updateUser(userId, {
        savingsGoals: goals
      });

      res.json({
        id: updated?.id,
        name: updated?.name,
        email: updated?.email,
        monthlyIncome: updated?.monthlyIncome,
        savingsGoal: updated?.savingsGoal,
        customCategories: updated?.customCategories || [],
        savingsGoals: updated?.savingsGoals || [],
        incomeLogs: updated?.incomeLogs || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/user/categories', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const { category } = req.body;

      if (!category) {
        res.status(400).json({ error: 'Category string is required' });
        return;
      }

      const user = db.findUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const categories = user.customCategories || [];
      const trimmed = category.trim();
      if (trimmed && !categories.includes(trimmed)) {
        categories.push(trimmed);
      }

      const updated = db.updateUser(userId, {
        customCategories: categories
      });

      res.json({
        id: updated?.id,
        name: updated?.name,
        email: updated?.email,
        monthlyIncome: updated?.monthlyIncome,
        savingsGoal: updated?.savingsGoal,
        customCategories: updated?.customCategories || [],
        savingsGoals: updated?.savingsGoals || [],
        incomeLogs: updated?.incomeLogs || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/user/categories', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const { category } = req.body;

      if (!category) {
        res.status(400).json({ error: 'Category is required' });
        return;
      }

      const user = db.findUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      let categories = user.customCategories || [];
      categories = categories.filter(c => c !== category);

      const updated = db.updateUser(userId, {
        customCategories: categories
      });

      res.json({
        id: updated?.id,
        name: updated?.name,
        email: updated?.email,
        monthlyIncome: updated?.monthlyIncome,
        savingsGoal: updated?.savingsGoal,
        customCategories: updated?.customCategories || [],
        savingsGoals: updated?.savingsGoals || [],
        incomeLogs: updated?.incomeLogs || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Expenses REST API ---
  app.get('/api/expenses', authenticateUser, (req, res) => {
    const userId = (req as any).userId;
    const expenses = db.getExpenses(userId);
    res.json(expenses);
  });

  app.post('/api/expenses', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const { amount, category, paymentMethod, note, date } = req.body;

      if (!amount || !category || !paymentMethod || !date) {
        res.status(400).json({ error: 'Amount, category, payment method, and date are required' });
        return;
      }

      const expense = db.createExpense(userId, {
        amount: Number(amount),
        category,
        paymentMethod,
        note: note || '',
        date
      });

      res.json(expense);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/expenses/:id', authenticateUser, (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = req.params.id;
      const { amount, category, paymentMethod, note, date } = req.body;

      const updated = db.updateExpense(id, userId, {
        amount: amount !== undefined ? Number(amount) : undefined,
        category,
        paymentMethod,
        note,
        date
      });

      if (!updated) {
        res.status(404).json({ error: 'Expense not found' });
        return;
      }

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/expenses/:id', authenticateUser, (req, res) => {
    const userId = (req as any).userId;
    const id = req.params.id;

    const deleted = db.deleteExpense(id, userId);
    if (!deleted) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }

    res.json({ success: true });
  });

  // --- Advanced Smart APIs ---

  // Voice Speech Parse API
  app.post('/api/expenses/voice', authenticateUser, async (req, res) => {
    try {
      const { transcript } = req.body;
      if (!transcript) {
        res.status(400).json({ error: 'Transcript string is required' });
        return;
      }

      const result = await AIService.parseVoiceTranscript(transcript);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Receipt Scan OCR API
  app.post('/api/expenses/scan', authenticateUser, async (req, res) => {
    try {
      const { image, mimeType } = req.body; // base64 payload & file type
      if (!image || !mimeType) {
        res.status(400).json({ error: 'Image base64 data and mimeType are required' });
        return;
      }

      const result = await AIService.scanReceiptOCR(image, mimeType);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // AI insights recommendation engine
  app.get('/api/ai/insights', authenticateUser, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const user = db.findUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User profile not found' });
        return;
      }

      const expenses = db.getExpenses(userId);
      const analysis = await AIService.analyzeFinances(user.monthlyIncome, user.savingsGoal, expenses);

      // Save insights to Database
      db.createInsights(userId, analysis.recommendations);

      res.json(analysis);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Chat Financial Assistant
  app.post('/api/ai/chat', authenticateUser, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { message, chatHistory } = req.body; // standard chat assistant input
      const user = db.findUserById(userId);
      if (!user) {
        res.status(444).json({ error: 'User profile offline' });
        return;
      }

      const expenses = db.getExpenses(userId);
      const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);

      // Connect with lazy initialized AI
      let systemPrompt = `
        You are FinAI Chat, a premium, minimalist personal financial voice & text advisor.
        Your style is sharp, clean, intelligent, and supportive. Avoid sales talk or verbose fluff.
        Provide ultra-clear, numbers-driven feedback using ₹ currency.
        
        DATA:
        - Monthly Income: ₹${user.monthlyIncome}
        - Savings Goal: ₹${user.savingsGoal}
        - Total expenses logged: ₹${totalSpent} over ${expenses.length} logs
        - Categories active: ${Array.from(new Set(expenses.map(e => e.category))).join(', ') || 'None'}
      `;

      let ai = null;
      try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
          ai = new GoogleGenAI({
            apiKey: apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
          });
        }
      } catch (e) {}

      if (ai) {
        const historyContext = chatHistory?.map((h: any) => ({
          role: h.sender === 'user' ? 'user' : 'model',
          parts: [{ text: h.text }]
        })) || [];

        const chat = ai.chats.create({
          model: 'gemini-3.5-flash',
          config: { systemInstruction: systemPrompt }
        });

        const response = await chat.sendMessage({ message });
        res.json({ answer: response.text });
      } else {
        // High quality fallback chat responses
        const lower = message.toLowerCase();
        let answer = "As your AI assistant (offline mode), I am monitoring your logged purchases. How can I guide you?";
        if (lower.includes('income') || lower.includes('earn')) {
          answer = `Your designated monthly income is specified as ₹${user.monthlyIncome.toLocaleString()}. Tracked savings objective is ₹${user.savingsGoal.toLocaleString()}. Let's organize expenditures to fulfill this metric.`;
        } else if (lower.includes('spend') || lower.includes('expense') || lower.includes('cost')) {
          answer = `Your collective recorded spending is ₹${totalSpent.toLocaleString()}. You have recorded ${expenses.length} separate items. Your current available ledger balance is ₹${(user.monthlyIncome - totalSpent).toLocaleString()}.`;
        } else if (lower.includes('tip') || lower.includes('advice') || lower.includes('save') || lower.includes('goal')) {
          answer = `To maximize your ₹${user.savingsGoal.toLocaleString()} target, prioritize cutting variable leaks such as "Entertainment" or "Shopping". Try tracking small expenditures daily to minimize credit leakage.`;
        }
        res.json({ answer });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });


  // --- Vite & Production Server config ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server launched and ready under http://localhost:${PORT}`);
  });
}

startServer();
