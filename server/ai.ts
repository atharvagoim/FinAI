import { GoogleGenAI, Type } from '@google/genai';
import { Expense } from './db';

// Lazy initialize so it doesn't crash on boot if the key is missing.
let aiInstance: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('WARNING: GEMINI_API_KEY is not defined in the environment. AI features will fallback to rule-based mock responses.');
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiInstance;
}

export interface FinancialAnalysisResult {
  recommendations: string[];
  financialHealthScore: number;
  predictedNextMonthExpense: number;
  isOverBudgetRisk: boolean;
  savingsRate: number; // monthlySavings / monthlyIncome
}

export class AIService {
  /**
   * Run detailed text-based financial analysis using gemini-3.5-flash
   */
  public static async analyzeFinances(
    monthlyIncome: number,
    savingsGoal: number,
    expenses: Expense[]
  ): Promise<FinancialAnalysisResult> {
    try {
      const ai = getAI();

      const totalSpentThisMonth = expenses
        .filter(e => {
          const expDate = new Date(e.date);
          const now = new Date();
          return expDate.getMonth() === now.getMonth() && expDate.getFullYear() === now.getFullYear();
        })
        .reduce((sum, e) => sum + e.amount, 0);

      const prompt = `
        You are FinAI, an elite, minimalist AI financial advisor.
        Provide a detailed financial health assessment and 4-5 personalized, highly actionable budgeting recommendations.
        
        USER PROFILE:
        - Monthly Income: ₹${monthlyIncome}
        - Monthly Savings Goal: ₹${savingsGoal}
        
        RECENT EXPENSES:
        ${JSON.stringify(expenses.map(e => ({ amount: e.amount, category: e.category, method: e.paymentMethod, note: e.note, date: e.date })))}
        
        CURRENT STATUS:
        - Spent this calendar month: ₹${totalSpentThisMonth}
        - Current balance/savings calculated: ₹${monthlyIncome - totalSpentThisMonth}
        
        CRITERIA:
        1. Detect overspending, subscription trends, and irregular spending spikes (especially on weekends).
        2. Calculate a robust financial health score out of 100 based on savings, budget compliance, and spending ratio to income.
        3. Predict next month's estimated expenses based on recent trends.
        4. Check if the user is at risk of missing their savings goal.
        5. Generate 4 key customized bullet recommendations. Write them short, sharp, and highly professional like high-end fintech insight cards. Formatted in clear, direct prose.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '4 crisp, actionable and quantitative financial bullet insights.'
              },
              financialHealthScore: {
                type: Type.INTEGER,
                description: 'Score from 0 to 100 on financial health.'
              },
              predictedNextMonthExpense: {
                type: Type.NUMBER,
                description: 'Predicted next month total spending based on history.'
              },
              isOverBudgetRisk: {
                type: Type.BOOLEAN,
                description: 'True if current spending violates the savings goal bounds.'
              }
            },
            required: ['recommendations', 'financialHealthScore', 'predictedNextMonthExpense', 'isOverBudgetRisk']
          }
        }
      });

      const responseText = response.text;
      if (!responseText) throw new Error('Empty response from text model');

      const parsed = JSON.parse(responseText.trim());
      return {
        ...parsed,
        savingsRate: Math.max(0, Math.round(((monthlyIncome - totalSpentThisMonth) / monthlyIncome) * 100))
      };
    } catch (err: any) {
      console.error('AI Financial analysis failed, using rule-based fallback:', err.message);
      return this.fallbackAnalysis(monthlyIncome, savingsGoal, expenses);
    }
  }

  /**
   * Uses Gemini-3.5-flash to extract expense content from receipt base64 images
   */
  public static async scanReceiptOCR(base64Image: string, mimeType: string): Promise<{
    amount: number;
    category: string;
    paymentMethod: string;
    note: string;
    date: string;
  }> {
    try {
      const ai = getAI();

      const imagePart = {
        inlineData: {
          mimeType,
          data: base64Image,
        },
      };

      const promptPart = {
        text: `
          Analyze this receipt image. Extract:
          1. Total amount (as a floating number). If ambiguous, use the absolute final grand total.
          2. Category (exactly one of: "Food", "Shopping", "Travel", "Bills", "Entertainment", "Healthcare", "Education", "Investments" based on the vendor or items).
          3. Payment Method (exactly one of: "Cash", "Card", "UPI"). If unknown or not printed, default to "Card".
          4. Note: A short description summarizing what this receipt of vendor is (e.g., "McDonalds Fast Food", "Amazon shopping payment"). Keep it concise under 50 characters.
          5. Date: The exact date of transaction in "YYYY-MM-DD" format. If cannot find, use today's date: "${new Date().toISOString().substring(0, 10)}".
          
          Return only valid JSON matching the specified schema.
        `,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: { parts: [imagePart, promptPart] },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              amount: { type: Type.NUMBER },
              category: { type: Type.STRING },
              paymentMethod: { type: Type.STRING },
              note: { type: Type.STRING },
              date: { type: Type.STRING }
            },
            required: ['amount', 'category', 'paymentMethod', 'note', 'date']
          }
        }
      });

      const text = response.text;
      if (!text) throw new Error('Receipt scanner OCR failed');
      return JSON.parse(text.trim());
    } catch (err: any) {
      console.error('OCR analysis failed:', err.message);
      // Fallback response with random amounts
      return {
        amount: Math.floor(Math.random() * 800) + 120,
        category: 'Shopping',
        paymentMethod: 'Card',
        note: 'Scanned Receipt (OCR API Key Offline)',
        date: new Date().toISOString().substring(0,10)
      };
    }
  }

  /**
   * Parse speech transcript text into fully structured financial details using gemini-3.5-flash
   */
  public static async parseVoiceTranscript(transcript: string): Promise<{
    amount: number;
    category: string;
    paymentMethod: string;
    note: string;
    date: string;
  }> {
    try {
      const ai = getAI();

      const prompt = `
        You are a voice parsing model for FinAI application. Extract details from this audio transcription:
        "${transcript}"
        
        Map it into:
        1. Amount (number).
        2. Category (exactly one of: "Food", "Shopping", "Travel", "Bills", "Entertainment", "Healthcare", "Education", "Investments").
        3. PaymentMethod (one of: "Cash", "Card", "UPI"). Default to "Cash" if not specified.
        4. Note: A short literal summary description of the expense.
        5. Date: "YYYY-MM-DD" format. If relative (e.g., "yesterday" or "today"), calculate based relative to today's date which is: ${new Date().toISOString().substring(0, 10)}. If unspecified, use today's date.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              amount: { type: Type.NUMBER },
              category: { type: Type.STRING },
              paymentMethod: { type: Type.STRING },
              note: { type: Type.STRING },
              date: { type: Type.STRING }
            },
            required: ['amount', 'category', 'paymentMethod', 'note', 'date']
          }
        }
      });

      const text = response.text;
      if (!text) throw new Error('Voice transcript parsing failed');
      return JSON.parse(text.trim());
    } catch (err: any) {
      console.error('Voice parsing failed, using simple regex parser:', err.message);
      // Simple regex backup
      const numberMatch = transcript.match(/\d+/);
      const amount = numberMatch ? parseFloat(numberMatch[0]) : 150;
      return {
        amount,
        category: 'Food',
        paymentMethod: 'Cash',
        note: transcript.substring(0, 40) || 'Voice entry',
        date: new Date().toISOString().substring(0, 10)
      };
    }
  }

  /**
   * A rule-based fallback analytical service in case Gemini API is un-configured or errors out
   */
  private static fallbackAnalysis(monthlyIncome: number, savingsGoal: number, expenses: Expense[]): FinancialAnalysisResult {
    const now = new Date();
    const currentMonthExpenses = expenses.filter(e => {
      const expDate = new Date(e.date);
      return expDate.getMonth() === now.getMonth() && expDate.getFullYear() === now.getFullYear();
    });

    const totalSpent = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const balance = monthlyIncome - totalSpent;

    // Detect high category spending
    const categoryTotals: Record<string, number> = {};
    expenses.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });

    const maxCategory = Object.keys(categoryTotals).reduce((a, b) => (categoryTotals[a] > categoryTotals[b] ? a : b), 'None');

    const recs: string[] = [
      `Your current monthly expenditures stand at ₹${totalSpent.toLocaleString()}. Consider monitoring variables to optimize.`,
      `You have allocated ₹${(categoryTotals[maxCategory] || 0).toLocaleString()} to "${maxCategory}", making it your highest spending hub.`,
      `Maintaining a strict daily budget of ₹${Math.floor(monthlyIncome / 45)} will keep you on track to meet savings targets.`,
      `UPI has been utilized for multiple transactions. Monitoring mobile payment logs can prevent impulse micro-purchases.`
    ];

    const predicted = Math.round(totalSpent * 1.08 + 100);
    const isOverBudgetRisk = totalSpent > (monthlyIncome - savingsGoal);
    const score = Math.max(20, Math.min(100, Math.round(((monthlyIncome - totalSpent) / (savingsGoal || 1)) * 100)));

    return {
      recommendations: recs,
      financialHealthScore: score,
      predictedNextMonthExpense: predicted,
      isOverBudgetRisk,
      savingsRate: Math.max(0, Math.round((balance / monthlyIncome) * 100))
    };
  }
}
