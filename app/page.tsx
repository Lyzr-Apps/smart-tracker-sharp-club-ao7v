'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { cn } from '@/lib/utils'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Label } from '@/components/ui/label'
import { HiOutlineCamera, HiOutlineChartBar, HiOutlineClock, HiOutlineSquares2X2, HiOutlineWallet, HiOutlineMagnifyingGlass, HiOutlinePencil, HiOutlineCheck, HiOutlineXMark, HiOutlinePlus, HiOutlineExclamationTriangle, HiOutlineArrowTrendingUp, HiOutlineArrowTrendingDown, HiOutlineLightBulb, HiOutlineReceiptPercent, HiOutlineChevronDown, HiOutlineChevronUp, HiOutlineFunnel, HiOutlineDocumentText } from 'react-icons/hi2'

// --- Constants ---
const RECEIPT_AGENT_ID = '699961fadeebc613f15864fc'
const INSIGHTS_AGENT_ID = '699961fa0fc64800c899baed'

const CATEGORIES = ['Groceries', 'Dining', 'Utilities', 'Transportation', 'Entertainment', 'Healthcare', 'Shopping', 'Other'] as const

const DEFAULT_BUDGETS: Budget[] = [
  { category: 'Groceries', limit: 500 },
  { category: 'Dining', limit: 300 },
  { category: 'Utilities', limit: 200 },
  { category: 'Transportation', limit: 150 },
  { category: 'Entertainment', limit: 200 },
  { category: 'Healthcare', limit: 300 },
  { category: 'Shopping', limit: 400 },
  { category: 'Other', limit: 150 },
]

const CATEGORY_COLORS: Record<string, string> = {
  Groceries: 'bg-emerald-600/20 text-emerald-400 border-emerald-600/30',
  Dining: 'bg-amber-600/20 text-amber-400 border-amber-600/30',
  Utilities: 'bg-sky-600/20 text-sky-400 border-sky-600/30',
  Transportation: 'bg-violet-600/20 text-violet-400 border-violet-600/30',
  Entertainment: 'bg-pink-600/20 text-pink-400 border-pink-600/30',
  Healthcare: 'bg-red-600/20 text-red-400 border-red-600/30',
  Shopping: 'bg-orange-600/20 text-orange-400 border-orange-600/30',
  Other: 'bg-slate-600/20 text-slate-400 border-slate-600/30',
}

const CATEGORY_BAR_COLORS: Record<string, string> = {
  Groceries: 'bg-emerald-500',
  Dining: 'bg-amber-500',
  Utilities: 'bg-sky-500',
  Transportation: 'bg-violet-500',
  Entertainment: 'bg-pink-500',
  Healthcare: 'bg-red-500',
  Shopping: 'bg-orange-500',
  Other: 'bg-slate-500',
}

const SAMPLE_EXPENSES: Expense[] = [
  { id: 's1', amount: 87.42, date: '2026-02-20', vendor: 'Whole Foods Market', category: 'Groceries', description: 'Weekly groceries including organic produce', createdAt: '2026-02-20T10:30:00Z' },
  { id: 's2', amount: 45.00, date: '2026-02-19', vendor: 'Shell Gas Station', category: 'Transportation', description: 'Regular unleaded fuel', createdAt: '2026-02-19T15:20:00Z' },
  { id: 's3', amount: 62.50, date: '2026-02-18', vendor: 'Olive Garden', category: 'Dining', description: 'Family dinner with appetizers', createdAt: '2026-02-18T19:00:00Z' },
  { id: 's4', amount: 129.99, date: '2026-02-17', vendor: 'Target', category: 'Shopping', description: 'Household essentials and clothing', createdAt: '2026-02-17T14:10:00Z' },
  { id: 's5', amount: 15.99, date: '2026-02-16', vendor: 'Netflix', category: 'Entertainment', description: 'Monthly streaming subscription', createdAt: '2026-02-16T00:00:00Z' },
  { id: 's6', amount: 95.00, date: '2026-02-15', vendor: 'City Power Co', category: 'Utilities', description: 'February electricity bill', createdAt: '2026-02-15T08:00:00Z' },
  { id: 's7', amount: 30.00, date: '2026-02-14', vendor: 'CVS Pharmacy', category: 'Healthcare', description: 'Over-the-counter medication', createdAt: '2026-02-14T11:45:00Z' },
  { id: 's8', amount: 22.50, date: '2026-02-13', vendor: 'Starbucks', category: 'Dining', description: 'Coffee and pastry', createdAt: '2026-02-13T09:15:00Z' },
]

// --- Types ---
interface Expense {
  id: string
  amount: number
  date: string
  vendor: string
  category: string
  description: string
  createdAt: string
}

interface Budget {
  category: string
  limit: number
}

interface ExtractedReceipt {
  amount: number
  date: string
  vendor: string
  category: string
  description: string
}

interface InsightsData {
  summary: string
  total_spent: number
  category_breakdown: Array<{ category: string; amount: number; percentage: number; trend: string }>
  budget_alerts: Array<{ category: string; spent: number; limit: number; percentage_used: number; status: string }>
  savings_tips: string[]
  month_over_month: string
}

// --- Helpers ---
function safeParseResult(result: any): any {
  if (!result) return {}
  if (typeof result === 'string') {
    try { return JSON.parse(result) } catch { return {} }
  }
  if (result.result && typeof result.result === 'string') {
    try { return JSON.parse(result.result) } catch { return result }
  }
  if (result.result && typeof result.result === 'object') {
    return result.result
  }
  return result
}

function formatCurrency(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(amount)) return '$0.00'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return 'Unknown date'
  try {
    const d = new Date(dateStr + 'T00:00:00')
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

function getCurrentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// --- Error Boundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Tab Components ---

function DashboardTab({
  expenses,
  budgets,
  onScanReceipt,
  sampleMode,
}: {
  expenses: Expense[]
  budgets: Budget[]
  onScanReceipt: () => void
  sampleMode: boolean
}) {
  const currentMonth = getCurrentMonth()
  const monthExpenses = expenses.filter(e => e.date?.startsWith(currentMonth))
  const totalSpent = monthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0)
  const totalBudget = budgets.reduce((sum, b) => sum + (b.limit || 0), 0)
  const remaining = totalBudget - totalSpent

  const categorySpending: Record<string, number> = {}
  monthExpenses.forEach(e => {
    const cat = e.category || 'Other'
    categorySpending[cat] = (categorySpending[cat] || 0) + (e.amount || 0)
  })
  const topCategory = Object.entries(categorySpending).sort((a, b) => b[1] - a[1])[0]

  const recentExpenses = [...expenses].sort((a, b) => {
    const da = a.createdAt || a.date || ''
    const db = b.createdAt || b.date || ''
    return db.localeCompare(da)
  }).slice(0, 10)

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-5 pt-5 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Smart Expense Tracker</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Keep your spending on track</p>
        </div>
        <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center border border-border">
          <span className="text-sm font-semibold text-muted-foreground">U</span>
        </div>
      </div>

      {/* Stats */}
      <div className="px-5 py-3 grid grid-cols-3 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Spent</p>
            <p className="text-lg font-bold text-foreground">{formatCurrency(totalSpent)}</p>
          </CardContent>
        </Card>
        <Card className={cn('border-border', remaining >= 0 ? 'bg-card' : 'bg-destructive/10')}>
          <CardContent className="p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Remaining</p>
            <p className={cn('text-lg font-bold', remaining >= 0 ? 'text-emerald-400' : 'text-red-400')}>{formatCurrency(remaining)}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Top Category</p>
            <p className="text-sm font-semibold text-foreground truncate">{topCategory ? topCategory[0] : '--'}</p>
            {topCategory && <p className="text-[10px] text-muted-foreground">{formatCurrency(topCategory[1])}</p>}
          </CardContent>
        </Card>
      </div>

      {/* Budget overview bar */}
      <div className="px-5 pb-2">
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs text-muted-foreground">Monthly Budget</p>
          <p className="text-xs text-muted-foreground">{formatCurrency(totalSpent)} / {formatCurrency(totalBudget)}</p>
        </div>
        <Progress value={totalBudget > 0 ? Math.min((totalSpent / totalBudget) * 100, 100) : 0} className="h-2" />
      </div>

      {/* Recent Expenses */}
      <div className="px-5 pt-3 pb-1 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Recent Expenses</h2>
        <Badge variant="secondary" className="text-[10px]">{expenses.length} total</Badge>
      </div>

      <ScrollArea className="flex-1 px-5 pb-24">
        {recentExpenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <HiOutlineReceiptPercent className="h-12 w-12 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">No expenses yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Tap the camera button to scan your first receipt</p>
          </div>
        ) : (
          <div className="space-y-2 pb-4">
            {recentExpenses.map(expense => (
              <Card key={expense.id} className="bg-card border-border hover:bg-secondary/50 transition-colors">
                <CardContent className="p-3 flex items-center gap-3">
                  <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center shrink-0', CATEGORY_BAR_COLORS[expense.category] || 'bg-slate-500', 'bg-opacity-20')}>
                    <HiOutlineReceiptPercent className="h-4 w-4 text-foreground/80" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{expense.vendor || 'Unknown'}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0 border', CATEGORY_COLORS[expense.category] || CATEGORY_COLORS['Other'])}>{expense.category}</Badge>
                      <span className="text-[10px] text-muted-foreground">{formatDate(expense.date)}</span>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-foreground shrink-0">{formatCurrency(expense.amount)}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* FAB */}
      <button
        onClick={onScanReceipt}
        className="fixed bottom-24 right-5 z-30 h-14 w-14 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/40 flex items-center justify-center transition-all hover:scale-105 active:scale-95"
      >
        <HiOutlineCamera className="h-6 w-6" />
      </button>
    </div>
  )
}

function BudgetTab({
  expenses,
  budgets,
  onUpdateBudget,
}: {
  expenses: Expense[]
  budgets: Budget[]
  onUpdateBudget: (category: string, limit: number) => void
}) {
  const [editingCategory, setEditingCategory] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')

  const currentMonth = getCurrentMonth()
  const monthExpenses = expenses.filter(e => e.date?.startsWith(currentMonth))

  const categorySpending: Record<string, number> = {}
  monthExpenses.forEach(e => {
    const cat = e.category || 'Other'
    categorySpending[cat] = (categorySpending[cat] || 0) + (e.amount || 0)
  })

  const totalBudget = budgets.reduce((sum, b) => sum + (b.limit || 0), 0)
  const totalSpent = Object.values(categorySpending).reduce((sum, v) => sum + v, 0)

  const startEdit = (cat: string, currentLimit: number) => {
    setEditingCategory(cat)
    setEditValue(String(currentLimit))
  }

  const saveEdit = (cat: string) => {
    const val = parseFloat(editValue)
    if (!isNaN(val) && val > 0) {
      onUpdateBudget(cat, val)
    }
    setEditingCategory(null)
    setEditValue('')
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-5 pb-3">
        <h1 className="text-xl font-bold tracking-tight text-foreground">Budget</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Manage your category spending limits</p>
      </div>

      {/* Summary */}
      <div className="px-5 pb-3">
        <Card className="bg-secondary/50 border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Monthly Budget</p>
              <p className="text-2xl font-bold text-foreground">{formatCurrency(totalBudget)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Spent So Far</p>
              <p className={cn('text-2xl font-bold', totalSpent > totalBudget ? 'text-red-400' : 'text-emerald-400')}>{formatCurrency(totalSpent)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <ScrollArea className="flex-1 px-5 pb-24">
        <div className="space-y-3 pb-4">
          {budgets.map(budget => {
            const spent = categorySpending[budget.category] || 0
            const pct = budget.limit > 0 ? (spent / budget.limit) * 100 : 0
            const isEditing = editingCategory === budget.category
            let statusColor = 'text-emerald-400'
            let barColor = 'bg-emerald-500'
            let statusLabel = ''
            if (pct > 100) {
              statusColor = 'text-red-400'
              barColor = 'bg-red-500'
              statusLabel = 'Exceeded'
            } else if (pct > 80) {
              statusColor = 'text-amber-400'
              barColor = 'bg-amber-500'
              statusLabel = 'Warning'
            } else if (pct > 60) {
              statusColor = 'text-yellow-400'
              barColor = 'bg-yellow-500'
            }

            return (
              <Card key={budget.category} className="bg-card border-border">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={cn('text-xs px-2 py-0.5 border', CATEGORY_COLORS[budget.category] || CATEGORY_COLORS['Other'])}>{budget.category}</Badge>
                      {statusLabel && (
                        <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0 border', statusLabel === 'Exceeded' ? 'text-red-400 border-red-600/30 bg-red-600/10' : 'text-amber-400 border-amber-600/30 bg-amber-600/10')}>
                          <HiOutlineExclamationTriangle className="h-3 w-3 mr-0.5" />
                          {statusLabel}
                        </Badge>
                      )}
                    </div>
                    {isEditing ? (
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="w-20 h-7 text-xs bg-input border-border"
                          onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(budget.category) }}
                        />
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-emerald-400 hover:text-emerald-300" onClick={() => saveEdit(budget.category)}>
                          <HiOutlineCheck className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground" onClick={() => setEditingCategory(null)}>
                          <HiOutlineXMark className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-muted-foreground hover:text-foreground" onClick={() => startEdit(budget.category, budget.limit)}>
                        <HiOutlinePencil className="h-3.5 w-3.5 mr-1" />
                        <span className="text-xs">Edit</span>
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-muted-foreground">{formatCurrency(spent)} spent</span>
                    <span className={statusColor}>{formatCurrency(budget.limit)} limit</span>
                  </div>
                  <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full transition-all duration-500', barColor)} style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 text-right">{Math.round(pct)}% used</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}

function InsightsTab({
  expenses,
  budgets,
  activeAgentId,
  setActiveAgentId,
}: {
  expenses: Expense[]
  budgets: Budget[]
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [insights, setInsights] = useState<InsightsData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const generateInsights = async () => {
    if (expenses.length === 0) {
      setError('Add some expenses first before generating insights.')
      return
    }
    setLoading(true)
    setError(null)
    setSuccessMsg(null)
    setActiveAgentId(INSIGHTS_AGENT_ID)

    try {
      const payload = {
        expenses: expenses.map(e => ({
          amount: e.amount,
          date: e.date,
          vendor: e.vendor,
          category: e.category,
          description: e.description,
        })),
        budgets: budgets.map(b => ({ category: b.category, limit: b.limit })),
        currentMonth: getCurrentMonth(),
      }

      const result = await callAIAgent(
        `Analyze my spending data and provide insights. Here is the data: ${JSON.stringify(payload)}`,
        INSIGHTS_AGENT_ID
      )

      if (result.success) {
        const parsed = safeParseResult(result?.response?.result)
        setInsights({
          summary: parsed?.summary ?? '',
          total_spent: parsed?.total_spent ?? 0,
          category_breakdown: Array.isArray(parsed?.category_breakdown) ? parsed.category_breakdown : [],
          budget_alerts: Array.isArray(parsed?.budget_alerts) ? parsed.budget_alerts : [],
          savings_tips: Array.isArray(parsed?.savings_tips) ? parsed.savings_tips : [],
          month_over_month: parsed?.month_over_month ?? '',
        })
        setSuccessMsg('Insights generated successfully!')
        setTimeout(() => setSuccessMsg(null), 3000)
      } else {
        setError('Failed to generate insights. Please try again.')
      }
    } catch (err) {
      setError('An error occurred while generating insights.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-5 pb-3">
        <h1 className="text-xl font-bold tracking-tight text-foreground">Insights</h1>
        <p className="text-xs text-muted-foreground mt-0.5">AI-powered spending analysis</p>
      </div>

      <div className="px-5 pb-3">
        <Button onClick={generateInsights} disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white">
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Analyzing...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <HiOutlineChartBar className="h-4 w-4" />
              Generate Insights
            </span>
          )}
        </Button>
      </div>

      {error && (
        <div className="px-5 pb-2">
          <div className="bg-destructive/10 border border-red-600/30 text-red-400 text-xs p-3 rounded-lg flex items-center gap-2">
            <HiOutlineExclamationTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="px-5 pb-2">
          <div className="bg-emerald-600/10 border border-emerald-600/30 text-emerald-400 text-xs p-3 rounded-lg flex items-center gap-2">
            <HiOutlineCheck className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        </div>
      )}

      <ScrollArea className="flex-1 px-5 pb-24">
        {loading ? (
          <div className="space-y-4 pb-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : insights ? (
          <div className="space-y-4 pb-4">
            {/* Summary */}
            {insights.summary && (
              <Card className="bg-card border-border">
                <CardHeader className="pb-2 px-4 pt-4">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <HiOutlineDocumentText className="h-4 w-4 text-emerald-400" />
                    Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <div className="text-sm text-muted-foreground">{renderMarkdown(insights.summary)}</div>
                </CardContent>
              </Card>
            )}

            {/* Total Spent */}
            {insights.total_spent > 0 && (
              <Card className="bg-emerald-600/10 border-emerald-600/20">
                <CardContent className="p-4 text-center">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Total Spent</p>
                  <p className="text-3xl font-bold text-emerald-400">{formatCurrency(insights.total_spent)}</p>
                </CardContent>
              </Card>
            )}

            {/* Category Breakdown */}
            {insights.category_breakdown.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader className="pb-2 px-4 pt-4">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <HiOutlineChartBar className="h-4 w-4 text-emerald-400" />
                    Category Breakdown
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  {insights.category_breakdown.map((cat, i) => (
                    <div key={i}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-foreground">{cat?.category ?? 'Unknown'}</span>
                          {cat?.trend === 'up' && <HiOutlineArrowTrendingUp className="h-3.5 w-3.5 text-red-400" />}
                          {cat?.trend === 'down' && <HiOutlineArrowTrendingDown className="h-3.5 w-3.5 text-emerald-400" />}
                        </div>
                        <span className="text-xs text-muted-foreground">{formatCurrency(cat?.amount)} ({cat?.percentage ?? 0}%)</span>
                      </div>
                      <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                        <div className={cn('h-full rounded-full transition-all duration-500', CATEGORY_BAR_COLORS[cat?.category ?? ''] || 'bg-emerald-500')} style={{ width: `${Math.min(cat?.percentage ?? 0, 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Budget Alerts */}
            {insights.budget_alerts.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader className="pb-2 px-4 pt-4">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <HiOutlineExclamationTriangle className="h-4 w-4 text-amber-400" />
                    Budget Alerts
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {insights.budget_alerts.map((alert, i) => (
                    <div key={i} className={cn('p-3 rounded-lg border', alert?.status === 'exceeded' ? 'bg-red-600/10 border-red-600/20' : 'bg-amber-600/10 border-amber-600/20')}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-foreground">{alert?.category ?? 'Unknown'}</span>
                        <Badge variant="outline" className={cn('text-[10px]', alert?.status === 'exceeded' ? 'text-red-400 border-red-600/30' : 'text-amber-400 border-amber-600/30')}>
                          {alert?.status === 'exceeded' ? 'Exceeded' : 'Warning'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(alert?.spent)} of {formatCurrency(alert?.limit)} ({alert?.percentage_used ?? 0}% used)
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Savings Tips */}
            {insights.savings_tips.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader className="pb-2 px-4 pt-4">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <HiOutlineLightBulb className="h-4 w-4 text-emerald-400" />
                    Savings Tips
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {insights.savings_tips.map((tip, i) => (
                    <div key={i} className="flex gap-2.5 p-2.5 rounded-lg bg-secondary/50">
                      <span className="text-emerald-400 font-bold text-xs mt-0.5 shrink-0">{i + 1}.</span>
                      <p className="text-xs text-muted-foreground">{typeof tip === 'string' ? tip : ''}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Month Over Month */}
            {insights.month_over_month && (
              <Card className="bg-card border-border">
                <CardHeader className="pb-2 px-4 pt-4">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <HiOutlineArrowTrendingUp className="h-4 w-4 text-emerald-400" />
                    Month Over Month
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <div className="text-sm text-muted-foreground">{renderMarkdown(insights.month_over_month)}</div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <HiOutlineChartBar className="h-14 w-14 text-muted-foreground/30 mb-4" />
            <p className="text-sm font-medium text-muted-foreground">No insights yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1 max-w-[200px]">Generate your first AI-powered spending report</p>
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

function HistoryTab({ expenses }: { expenses: Expense[] }) {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filtered = expenses
    .filter(e => {
      const matchesSearch = !search || (e.vendor?.toLowerCase().includes(search.toLowerCase()) || e.description?.toLowerCase().includes(search.toLowerCase()))
      const matchesCategory = categoryFilter === 'all' || e.category === categoryFilter
      return matchesSearch && matchesCategory
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))

  // Group by date
  const grouped: Record<string, Expense[]> = {}
  filtered.forEach(e => {
    const d = e.date || 'Unknown'
    if (!grouped[d]) grouped[d] = []
    grouped[d].push(e)
  })

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-5 pb-3">
        <h1 className="text-xl font-bold tracking-tight text-foreground">History</h1>
        <p className="text-xs text-muted-foreground mt-0.5">All your tracked expenses</p>
      </div>

      {/* Search & Filter */}
      <div className="px-5 pb-3 space-y-2">
        <div className="relative">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search vendors or descriptions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-input border-border text-sm h-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="bg-input border-border text-sm h-9">
            <div className="flex items-center gap-2">
              <HiOutlineFunnel className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder="All categories" />
            </div>
          </SelectTrigger>
          <SelectContent className="bg-popover border-border">
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <ScrollArea className="flex-1 px-5 pb-24">
        {Object.keys(grouped).length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <HiOutlineClock className="h-14 w-14 text-muted-foreground/30 mb-4" />
            <p className="text-sm font-medium text-muted-foreground">No expenses found</p>
            <p className="text-xs text-muted-foreground/60 mt-1">{search || categoryFilter !== 'all' ? 'Try adjusting your filters' : 'Scan a receipt to get started'}</p>
          </div>
        ) : (
          <div className="space-y-4 pb-4">
            {Object.entries(grouped).map(([date, items]) => (
              <div key={date}>
                <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">{formatDate(date)}</p>
                <div className="space-y-2">
                  {items.map(expense => {
                    const isExpanded = expandedId === expense.id
                    return (
                      <Card key={expense.id} className="bg-card border-border cursor-pointer hover:bg-secondary/30 transition-colors" onClick={() => setExpandedId(isExpanded ? null : expense.id)}>
                        <CardContent className="p-3">
                          <div className="flex items-center gap-3">
                            <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center shrink-0', CATEGORY_BAR_COLORS[expense.category] || 'bg-slate-500', 'bg-opacity-20')}>
                              <HiOutlineReceiptPercent className="h-4 w-4 text-foreground/80" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">{expense.vendor || 'Unknown'}</p>
                              <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0 border mt-0.5', CATEGORY_COLORS[expense.category] || CATEGORY_COLORS['Other'])}>{expense.category}</Badge>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <p className="text-sm font-semibold text-foreground">{formatCurrency(expense.amount)}</p>
                              {isExpanded ? <HiOutlineChevronUp className="h-4 w-4 text-muted-foreground" /> : <HiOutlineChevronDown className="h-4 w-4 text-muted-foreground" />}
                            </div>
                          </div>
                          {isExpanded && (
                            <div className="mt-3 pt-3 border-t border-border space-y-1.5">
                              <div className="flex justify-between">
                                <span className="text-xs text-muted-foreground">Description</span>
                                <span className="text-xs text-foreground text-right max-w-[60%]">{expense.description || '--'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-xs text-muted-foreground">Date</span>
                                <span className="text-xs text-foreground">{formatDate(expense.date)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-xs text-muted-foreground">Amount</span>
                                <span className="text-xs text-foreground font-semibold">{formatCurrency(expense.amount)}</span>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

// --- Receipt Scanner Modal ---
function ReceiptScannerModal({
  open,
  onClose,
  onSave,
  activeAgentId,
  setActiveAgentId,
}: {
  open: boolean
  onClose: () => void
  onSave: (expense: Expense) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [step, setStep] = useState<'upload' | 'processing' | 'confirm' | 'error'>('upload')
  const [extractedData, setExtractedData] = useState<ExtractedReceipt | null>(null)
  const [editableData, setEditableData] = useState<ExtractedReceipt>({ amount: 0, date: '', vendor: '', category: 'Other', description: '' })
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resetModal = () => {
    setStep('upload')
    setExtractedData(null)
    setEditableData({ amount: 0, date: '', vendor: '', category: 'Other', description: '' })
    setErrorMsg('')
    setSuccessMsg('')
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setStep('processing')
    setErrorMsg('')
    setActiveAgentId(RECEIPT_AGENT_ID)

    try {
      const uploadResult = await uploadFiles(file)
      const assetIds = Array.isArray(uploadResult?.asset_ids) ? uploadResult.asset_ids : (uploadResult?.asset_ids ? [uploadResult.asset_ids] : [])

      if (assetIds.length === 0) {
        setErrorMsg('Failed to upload file. Please try again.')
        setStep('error')
        setActiveAgentId(null)
        return
      }

      const result = await callAIAgent(
        'Extract expense data from this receipt',
        RECEIPT_AGENT_ID,
        { assets: assetIds }
      )

      if (result.success) {
        const parsed = safeParseResult(result?.response?.result)
        const data: ExtractedReceipt = {
          amount: typeof parsed?.amount === 'number' ? parsed.amount : parseFloat(parsed?.amount) || 0,
          date: parsed?.date ?? new Date().toISOString().split('T')[0],
          vendor: parsed?.vendor ?? '',
          category: parsed?.category ?? 'Other',
          description: parsed?.description ?? '',
        }
        setExtractedData(data)
        setEditableData({ ...data })
        setStep('confirm')
      } else {
        setErrorMsg('Failed to extract receipt data. Please try again.')
        setStep('error')
      }
    } catch (err) {
      setErrorMsg('An error occurred while processing the receipt.')
      setStep('error')
    } finally {
      setActiveAgentId(null)
    }
  }

  const handleSave = () => {
    const expense: Expense = {
      id: generateId(),
      amount: editableData.amount,
      date: editableData.date,
      vendor: editableData.vendor,
      category: editableData.category,
      description: editableData.description,
      createdAt: new Date().toISOString(),
    }
    onSave(expense)
    setSuccessMsg('Expense saved successfully!')
    setTimeout(() => {
      resetModal()
      onClose()
    }, 1200)
  }

  const handleClose = () => {
    resetModal()
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose() }}>
      <DialogContent className="bg-card border-border max-w-md mx-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <HiOutlineCamera className="h-5 w-5 text-emerald-400" />
            Scan Receipt
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-xs">
            Upload a receipt image to automatically extract expense data
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div className="space-y-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:border-emerald-600/50 hover:bg-secondary/30 transition-colors"
            >
              <HiOutlineCamera className="h-10 w-10 mx-auto text-muted-foreground/50 mb-3" />
              <p className="text-sm font-medium text-foreground">Tap to upload receipt</p>
              <p className="text-xs text-muted-foreground mt-1">Supports JPG, PNG, PDF</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        )}

        {step === 'processing' && (
          <div className="py-8 text-center space-y-4">
            <div className="h-12 w-12 mx-auto border-3 border-emerald-600/30 border-t-emerald-500 rounded-full animate-spin" />
            <div>
              <p className="text-sm font-medium text-foreground">Processing receipt...</p>
              <p className="text-xs text-muted-foreground mt-1">AI is extracting expense data</p>
            </div>
            <div className="space-y-2 px-4">
              <Skeleton className="h-4 w-3/4 mx-auto" />
              <Skeleton className="h-4 w-1/2 mx-auto" />
            </div>
          </div>
        )}

        {step === 'confirm' && (
          <div className="space-y-4">
            {successMsg && (
              <div className="bg-emerald-600/10 border border-emerald-600/30 text-emerald-400 text-xs p-3 rounded-lg flex items-center gap-2">
                <HiOutlineCheck className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
            <div className="space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Vendor</Label>
                <Input
                  value={editableData.vendor}
                  onChange={(e) => setEditableData(prev => ({ ...prev, vendor: e.target.value }))}
                  className="bg-input border-border text-sm mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Amount ($)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={editableData.amount}
                    onChange={(e) => setEditableData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                    className="bg-input border-border text-sm mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Date</Label>
                  <Input
                    type="date"
                    value={editableData.date}
                    onChange={(e) => setEditableData(prev => ({ ...prev, date: e.target.value }))}
                    className="bg-input border-border text-sm mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Category</Label>
                <Select value={editableData.category} onValueChange={(v) => setEditableData(prev => ({ ...prev, category: v }))}>
                  <SelectTrigger className="bg-input border-border text-sm mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border">
                    {CATEGORIES.map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Description</Label>
                <Input
                  value={editableData.description}
                  onChange={(e) => setEditableData(prev => ({ ...prev, description: e.target.value }))}
                  className="bg-input border-border text-sm mt-1"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={handleClose} className="flex-1 border-border text-muted-foreground hover:text-foreground">
                Cancel
              </Button>
              <Button onClick={handleSave} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white">
                <HiOutlineCheck className="h-4 w-4 mr-1" />
                Save Expense
              </Button>
            </div>
          </div>
        )}

        {step === 'error' && (
          <div className="py-6 text-center space-y-4">
            <div className="h-12 w-12 mx-auto bg-destructive/10 rounded-full flex items-center justify-center">
              <HiOutlineExclamationTriangle className="h-6 w-6 text-red-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Processing Failed</p>
              <p className="text-xs text-muted-foreground mt-1">{errorMsg}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleClose} className="flex-1 border-border text-muted-foreground hover:text-foreground">Cancel</Button>
              <Button onClick={resetModal} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white">Try Again</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// --- Agent Status Bar ---
function AgentStatusBar({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: RECEIPT_AGENT_ID, name: 'Receipt Extraction', purpose: 'Extracts expense data from receipt images' },
    { id: INSIGHTS_AGENT_ID, name: 'Spending Insights', purpose: 'Analyzes spending patterns and provides tips' },
  ]

  return (
    <Card className="bg-card border-border mx-5 mb-4">
      <CardContent className="p-3">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2 font-semibold">AI Agents</p>
        <div className="space-y-1.5">
          {agents.map(agent => {
            const isActive = activeAgentId === agent.id
            return (
              <div key={agent.id} className="flex items-center gap-2.5">
                <div className={cn('h-2 w-2 rounded-full shrink-0 transition-colors', isActive ? 'bg-emerald-400 animate-pulse' : 'bg-muted-foreground/30')} />
                <div className="min-w-0">
                  <p className={cn('text-xs font-medium truncate', isActive ? 'text-emerald-400' : 'text-foreground/70')}>{agent.name}</p>
                  <p className="text-[10px] text-muted-foreground/60 truncate">{agent.purpose}</p>
                </div>
                {isActive && <Badge className="text-[9px] ml-auto bg-emerald-600/20 text-emerald-400 border-emerald-600/30 shrink-0">Active</Badge>}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// --- Main Page ---
export default function Page() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'budget' | 'insights' | 'history'>('dashboard')
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [budgets, setBudgets] = useState<Budget[]>(DEFAULT_BUDGETS)
  const [sampleMode, setSampleMode] = useState(false)
  const [scanModalOpen, setScanModalOpen] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  // Load from localStorage on mount
  useEffect(() => {
    setMounted(true)
    try {
      const savedExpenses = localStorage.getItem('expense_tracker_expenses')
      if (savedExpenses) {
        const parsed = JSON.parse(savedExpenses)
        if (Array.isArray(parsed)) setExpenses(parsed)
      }
      const savedBudgets = localStorage.getItem('expense_tracker_budgets')
      if (savedBudgets) {
        const parsed = JSON.parse(savedBudgets)
        if (Array.isArray(parsed)) setBudgets(parsed)
      }
    } catch {}
  }, [])

  // Persist to localStorage
  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem('expense_tracker_expenses', JSON.stringify(expenses))
    } catch {}
  }, [expenses, mounted])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem('expense_tracker_budgets', JSON.stringify(budgets))
    } catch {}
  }, [budgets, mounted])

  const displayExpenses = sampleMode ? [...SAMPLE_EXPENSES, ...expenses] : expenses

  const addExpense = (expense: Expense) => {
    setExpenses(prev => [expense, ...prev])
  }

  const updateBudget = (category: string, limit: number) => {
    setBudgets(prev => prev.map(b => b.category === category ? { ...b, limit } : b))
  }

  const tabs = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: HiOutlineSquares2X2 },
    { id: 'budget' as const, label: 'Budget', icon: HiOutlineWallet },
    { id: 'insights' as const, label: 'Insights', icon: HiOutlineChartBar },
    { id: 'history' as const, label: 'History', icon: HiOutlineClock },
  ]

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="h-8 w-8 border-2 border-emerald-600/30 border-t-emerald-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex flex-col max-w-lg mx-auto relative">
        {/* Sample Data Toggle */}
        <div className="absolute top-5 right-5 z-20 flex items-center gap-2">
          <Label htmlFor="sample-toggle" className="text-[10px] text-muted-foreground cursor-pointer">Sample Data</Label>
          <button
            id="sample-toggle"
            role="switch"
            aria-checked={sampleMode}
            onClick={() => setSampleMode(!sampleMode)}
            className={cn('relative inline-flex h-5 w-9 items-center rounded-full transition-colors', sampleMode ? 'bg-emerald-600' : 'bg-secondary')}
          >
            <span className={cn('inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform', sampleMode ? 'translate-x-[18px]' : 'translate-x-[3px]')} />
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {activeTab === 'dashboard' && (
            <DashboardTab
              expenses={displayExpenses}
              budgets={budgets}
              onScanReceipt={() => setScanModalOpen(true)}
              sampleMode={sampleMode}
            />
          )}
          {activeTab === 'budget' && (
            <BudgetTab
              expenses={displayExpenses}
              budgets={budgets}
              onUpdateBudget={updateBudget}
            />
          )}
          {activeTab === 'insights' && (
            <InsightsTab
              expenses={displayExpenses}
              budgets={budgets}
              activeAgentId={activeAgentId}
              setActiveAgentId={setActiveAgentId}
            />
          )}
          {activeTab === 'history' && (
            <HistoryTab expenses={displayExpenses} />
          )}

          {/* Agent Status */}
          <AgentStatusBar activeAgentId={activeAgentId} />
        </div>

        {/* Bottom Navigation */}
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-lg border-t border-border">
          <div className="max-w-lg mx-auto flex">
            {tabs.map(tab => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn('flex-1 flex flex-col items-center gap-0.5 py-3 px-2 transition-colors', isActive ? 'text-emerald-400' : 'text-muted-foreground hover:text-foreground')}
                >
                  <Icon className={cn('h-5 w-5', isActive && 'drop-shadow-[0_0_6px_rgba(52,211,153,0.5)]')} />
                  <span className="text-[10px] font-medium">{tab.label}</span>
                  {isActive && <div className="h-0.5 w-4 bg-emerald-400 rounded-full mt-0.5" />}
                </button>
              )
            })}
          </div>
        </div>

        {/* Receipt Scanner Modal */}
        <ReceiptScannerModal
          open={scanModalOpen}
          onClose={() => setScanModalOpen(false)}
          onSave={addExpense}
          activeAgentId={activeAgentId}
          setActiveAgentId={setActiveAgentId}
        />
      </div>
    </ErrorBoundary>
  )
}
