'use client'

import { useEffect, useState } from 'react'
import {
  BookmarkIcon,
  ChefHatIcon,
  ClockIcon,
  GripVerticalIcon,
  MenuIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  RefrigeratorIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'
import {
  createSheetItem,
  deleteSheetItem,
  fetchSheetItems,
  updateSheetItem,
} from '@/lib/sheets'

export type MainTabKey =
  | 'inventory-recipe'
  | 'expiring-recipe'
  | 'my-fridge'
  | 'my-recipes'
  | 'wishlist'

export interface FridgeIngredient {
  id: string
  name: string
  quantity: string
  unit: string
  expiryDate: string
}

export interface RecommendedRecipe {
  id: string
  title: string
  summary: string
  cookingTime: string
  usedIngredients: string[]
  additionalIngredients: string[]
  steps: string[]
}

export interface CustomRecipe {
  id: string
  title: string
  ingredients: string
  cookingTime: string
  steps: string
  memo: string
}

const unitOptions = ['개', 'g', 'kg', 'ml', 'L', '팩', '봉', '모', '알']

function getDdayInfo(expiryDate: string): {
  label: string
  isUrgent: boolean
  isExpired: boolean
} | null {
  if (!expiryDate) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [year, month, day] = expiryDate.split('-').map(Number)
  if (!year || !month || !day) return null
  const target = new Date(year, month - 1, day)
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    return { label: `D+${Math.abs(diffDays)} 만료`, isUrgent: true, isExpired: true }
  }
  if (diffDays === 0) {
    return { label: 'D-Day', isUrgent: true, isExpired: false }
  }
  if (diffDays <= 3) {
    return { label: `D-${diffDays} 임박`, isUrgent: true, isExpired: false }
  }
  return { label: `D-${diffDays}`, isUrgent: false, isExpired: false }
}

const tabs: { key: MainTabKey; label: string; shortLabel: string }[] = [
  { key: 'inventory-recipe', label: '재고 레시피 추천', shortLabel: '재고 추천' },
  { key: 'expiring-recipe', label: '유통기한 임박 소진', shortLabel: '임박 소진' },
  { key: 'my-fridge', label: '나의 냉장고', shortLabel: '냉장고' },
  { key: 'my-recipes', label: '내 수제 레시피함', shortLabel: '수제 레시피' },
  { key: 'wishlist', label: '찜 목록', shortLabel: '찜 목록' },
]

const btnPrimary =
  'bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium whitespace-nowrap transition-all active:translate-y-px cursor-pointer'

const btnOutline =
  'border-border bg-card text-foreground hover:bg-secondary inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-all cursor-pointer'

export default function TereoMeokjaApp() {
  const [activeTab, setActiveTab] = useState<MainTabKey>('my-fridge')
  const [menuOpen, setMenuOpen] = useState(false)

  // 찜 목록 수정 & 선택 모달 상태
  const [wishlistEditOpen, setWishlistEditOpen] = useState(false)
  const [editingWishlistId, setEditingWishlistId] = useState<string | null>(null)
  const [wishTitle, setWishTitle] = useState('')
  const [wishCookingTime, setWishCookingTime] = useState('')
  const [wishIngredients, setWishIngredients] = useState('')
  const [wishSteps, setWishSteps] = useState('')
  const [wishlistChoiceOpen, setWishlistChoiceOpen] = useState(false)

  const openWishlistEditModal = (recipe: RecommendedRecipe) => {
    setEditingWishlistId(recipe.id)
    setWishTitle(recipe.title)
    setWishCookingTime(recipe.cookingTime)
    const allIngredients = [...recipe.usedIngredients, ...recipe.additionalIngredients]
    setWishIngredients(allIngredients.join(', '))
    setWishSteps(recipe.steps.join('\n'))
    setWishlistChoiceOpen(false)
    setWishlistEditOpen(true)
  }

  const handleWishlistEditComplete = (e: React.FormEvent) => {
    e.preventDefault()
    if (!wishTitle.trim()) return
    setWishlistChoiceOpen(true)
  }

  const handleMoveToCustomRecipes = () => {
    const trimmedTitle = wishTitle.trim()
    if (!trimmedTitle) return

    const newId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const newRecipe = {
      id: newId,
      title: trimmedTitle,
      cookingTime: wishCookingTime.trim() || '시간 미정',
      ingredients: wishIngredients.trim(),
      steps: wishSteps.trim(),
      memo: '',
    }

    setCustomRecipes((prev) => [...prev, newRecipe])
    void createSheetItem('homemade_recipes', {
      id: newId,
      order: customRecipes.length,
      title: newRecipe.title,
      cookingTime: newRecipe.cookingTime,
      ingredientsJson: JSON.stringify(newRecipe.ingredients),
      stepsJson: JSON.stringify(newRecipe.steps),
      memo: '',
    }).catch(console.error)

    if (editingWishlistId) {
      setWishlist((prev) => prev.filter((item) => item.id !== editingWishlistId))
      void deleteSheetItem('wishlist_recipes', editingWishlistId).catch(console.error)
    }

    setWishlistChoiceOpen(false)
    setWishlistEditOpen(false)
    setEditingWishlistId(null)
  }

  const handleSaveToWishlist = () => {
    const trimmedTitle = wishTitle.trim()
    if (!trimmedTitle || !editingWishlistId) return

    const parsedIngredients = wishIngredients
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const parsedSteps = wishSteps
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    setWishlist((prev) =>
      prev.map((item) =>
        item.id === editingWishlistId
          ? {
              ...item,
              title: trimmedTitle,
              cookingTime: wishCookingTime.trim() || '시간 미정',
              usedIngredients: parsedIngredients,
              additionalIngredients: [],
              steps: parsedSteps,
            }
          : item
      )
    )

    void updateSheetItem('wishlist_recipes', editingWishlistId, {
      title: trimmedTitle,
      ingredientsJson: JSON.stringify(parsedIngredients),
      stepsJson: JSON.stringify(parsedSteps),
    }).catch(console.error)

    setWishlistChoiceOpen(false)
    setWishlistEditOpen(false)
    setEditingWishlistId(null)
  }

  // 재고 레시피 추천 상태
  const [inventoryRecipes, setInventoryRecipes] = useState<RecommendedRecipe[]>([])
  const [inventoryLoading, setInventoryLoading] = useState(false)
  const [inventoryError, setInventoryError] = useState<string | null>(null)

  // 유통기한 임박 소진 레시피 추천 상태
  const [expiringRecipes, setExpiringRecipes] = useState<RecommendedRecipe[]>([])
  const [expiringLoading, setExpiringLoading] = useState(false)
  const [expiringError, setExpiringError] = useState<string | null>(null)

  // 찜 목록 상태
  const [wishlist, setWishlist] = useState<RecommendedRecipe[]>([])

  // 내 수제 레시피함 상태
  const [customRecipes, setCustomRecipes] = useState<CustomRecipe[]>([])
  const [recipeModalOpen, setRecipeModalOpen] = useState(false)
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null)
  const [recipeTitle, setRecipeTitle] = useState('')
  const [recipeIngredients, setRecipeIngredients] = useState('')
  const [recipeCookingTime, setRecipeCookingTime] = useState('')
  const [recipeSteps, setRecipeSteps] = useState('')
  const [recipeMemo, setRecipeMemo] = useState('')
  const [draggedRecipeIndex, setDraggedRecipeIndex] = useState<number | null>(null)

  const openNewRecipeModal = () => {
    setEditingRecipeId(null)
    setRecipeTitle('')
    setRecipeIngredients('')
    setRecipeCookingTime('')
    setRecipeSteps('')
    setRecipeMemo('')
    setRecipeModalOpen(true)
  }

  const openEditRecipeModal = (recipe: CustomRecipe) => {
    setEditingRecipeId(recipe.id)
    setRecipeTitle(recipe.title)
    setRecipeIngredients(recipe.ingredients)
    setRecipeCookingTime(recipe.cookingTime)
    setRecipeSteps(recipe.steps)
    setRecipeMemo(recipe.memo)
    setRecipeModalOpen(true)
  }

  const handleSaveCustomRecipe = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedTitle = recipeTitle.trim()
    if (!trimmedTitle) return

    const data = {
      title: trimmedTitle,
      ingredients: recipeIngredients.trim(),
      cookingTime: recipeCookingTime.trim() || '시간 미정',
      steps: recipeSteps.trim(),
      memo: recipeMemo.trim(),
    }

    if (editingRecipeId) {
      setCustomRecipes((prev) =>
        prev.map((item) => (item.id === editingRecipeId ? { ...item, ...data } : item))
      )
      void updateSheetItem('homemade_recipes', editingRecipeId, {
        title: data.title,
        cookingTime: data.cookingTime,
        ingredientsJson: JSON.stringify(data.ingredients),
        stepsJson: JSON.stringify(data.steps),
        memo: data.memo,
      }).catch(console.error)
    } else {
      const newId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const order = customRecipes.length
      setCustomRecipes((prev) => [...prev, { id: newId, ...data }])
      void createSheetItem('homemade_recipes', {
        id: newId,
        order,
        title: data.title,
        cookingTime: data.cookingTime,
        ingredientsJson: JSON.stringify(data.ingredients),
        stepsJson: JSON.stringify(data.steps),
        memo: data.memo,
      }).catch(console.error)
    }
    setRecipeModalOpen(false)
  }

  const handleDeleteCustomRecipe = (id: string) => {
    setCustomRecipes((prev) => prev.filter((item) => item.id !== id))
    void deleteSheetItem('homemade_recipes', id).catch(console.error)
  }

  const handleRecipeDrop = (targetIndex: number) => {
    if (draggedRecipeIndex === null || draggedRecipeIndex === targetIndex) {
      setDraggedRecipeIndex(null)
      return
    }
    const next = [...customRecipes]
    const [moved] = next.splice(draggedRecipeIndex, 1)
    next.splice(targetIndex, 0, moved)
    setCustomRecipes(next)
    setDraggedRecipeIndex(null)
    next.forEach((item, idx) => {
      void updateSheetItem('homemade_recipes', item.id, { order: idx }).catch(console.error)
    })
  }

  const [customSyncing, setCustomSyncing] = useState(false)
  const handleLoadCustomRecipesFromSheet = async () => {
    setCustomSyncing(true)
    try {
      const rows = await fetchSheetItems<{
        id?: string
        order?: number | string
        title?: string
        cookingTime?: string
        ingredientsJson?: string
        stepsJson?: string
        memo?: string
      }>('homemade_recipes')
      const sorted = [...rows]
        .filter((r) => r.title)
        .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
      setCustomRecipes(
        sorted.map((r, idx) => {
          let ing = String(r.ingredientsJson || '')
          let stp = String(r.stepsJson || '')
          try {
            const parsedIng = JSON.parse(ing)
            if (typeof parsedIng === 'string') ing = parsedIng
          } catch {
            // keep raw string
          }
          try {
            const parsedStp = JSON.parse(stp)
            if (typeof parsedStp === 'string') stp = parsedStp
          } catch {
            // keep raw string
          }
          return {
            id: String(r.id || `sheet-custom-${idx}`),
            title: String(r.title || ''),
            cookingTime: String(r.cookingTime || '시간 미정'),
            ingredients: ing,
            steps: stp,
            memo: String(r.memo || ''),
          }
        })
      )
    } catch (err) {
      console.error(err)
    } finally {
      setCustomSyncing(false)
    }
  }

  const handleFetchInventoryRecipes = async () => {
    if (ingredients.length === 0) {
      setInventoryError('냉장고에 등록된 재료가 없습니다. 나의 냉장고 탭에서 재료를 먼저 추가해 주세요.')
      return
    }
    setInventoryLoading(true)
    setInventoryError(null)
    try {
      const res = await fetch('/api/recipes/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredients: ingredients.map(({ name, quantity, unit }) => ({
            name,
            quantity,
            unit,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setInventoryError(data.error || '레시피 추천을 불러오지 못했습니다.')
        return
      }
      const mapped: RecommendedRecipe[] = (data.recipes ?? []).map(
        (r: Omit<RecommendedRecipe, 'id'>, idx: number) => ({
          ...r,
          id: `inv-${Date.now()}-${idx}`,
        })
      )
      setInventoryRecipes(mapped)
    } catch {
      setInventoryError('네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setInventoryLoading(false)
    }
  }

  const handleFetchExpiringRecipes = async () => {
    const urgentIngredients: { name: string; quantity: string; unit: string; ddayLabel: string }[] = []
    const otherIngredients: { name: string; quantity: string; unit: string }[] = []

    for (const item of ingredients) {
      const dday = getDdayInfo(item.expiryDate)
      if (dday && dday.isUrgent) {
        urgentIngredients.push({
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          ddayLabel: dday.label,
        })
      } else {
        otherIngredients.push({
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
        })
      }
    }

    if (urgentIngredients.length === 0) {
      setExpiringError('유통기한 임박(D-3 이하) 재료가 없습니다. 나의 냉장고에서 유통기한을 등록해 주세요.')
      return
    }

    setExpiringLoading(true)
    setExpiringError(null)
    try {
      const res = await fetch('/api/recipes/expiring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urgentIngredients, otherIngredients }),
      })
      const data = await res.json()
      if (!res.ok) {
        setExpiringError(data.error || '임박 재료 레시피 추천을 불러오지 못했습니다.')
        return
      }
      const mapped: RecommendedRecipe[] = (data.recipes ?? []).map(
        (r: Omit<RecommendedRecipe, 'id'>, idx: number) => ({
          ...r,
          id: `exp-${Date.now()}-${idx}`,
        })
      )
      setExpiringRecipes(mapped)
    } catch {
      setExpiringError('네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setExpiringLoading(false)
    }
  }

  const isWishlisted = (title: string) => wishlist.some((item) => item.title === title)

  const handleToggleWishlist = (recipe: RecommendedRecipe) => {
    const existing = wishlist.find((item) => item.title === recipe.title)
    if (existing) {
      setWishlist((prev) => prev.filter((item) => item.title !== recipe.title))
      void deleteSheetItem('wishlist_recipes', existing.id).catch(console.error)
    } else {
      setWishlist((prev) => [...prev, recipe])
      void createSheetItem('wishlist_recipes', {
        id: recipe.id,
        mode: recipe.id.startsWith('exp-') ? 'expiring' : 'inventory',
        title: recipe.title,
        ingredientsJson: JSON.stringify([
          ...recipe.usedIngredients,
          ...recipe.additionalIngredients,
        ]),
        stepsJson: JSON.stringify(recipe.steps),
      }).catch(console.error)
    }
  }

  const [wishlistSyncing, setWishlistSyncing] = useState(false)
  const handleLoadWishlistFromSheet = async () => {
    setWishlistSyncing(true)
    try {
      const rows = await fetchSheetItems<{
        id?: string
        mode?: string
        title?: string
        ingredientsJson?: string
        stepsJson?: string
      }>('wishlist_recipes')
      setWishlist(
        rows
          .filter((r) => r.title)
          .map((r, idx) => {
            let parsedIng: string[] = []
            let parsedSteps: string[] = []
            try {
              parsedIng = JSON.parse(String(r.ingredientsJson || '[]'))
            } catch {
              parsedIng = []
            }
            try {
              parsedSteps = JSON.parse(String(r.stepsJson || '[]'))
            } catch {
              parsedSteps = []
            }
            return {
              id: String(r.id || `sheet-wish-${idx}`),
              title: String(r.title || ''),
              summary: r.mode === 'expiring' ? '유통기한 임박 소진 추천' : '재고 레시피 추천',
              cookingTime: '추천',
              usedIngredients: Array.isArray(parsedIng) ? parsedIng : [],
              additionalIngredients: [],
              steps: Array.isArray(parsedSteps) ? parsedSteps : [],
            }
          })
      )
    } catch (err) {
      console.error(err)
    } finally {
      setWishlistSyncing(false)
    }
  }

  // 나의 냉장고 상태 (초기값 빈 배열)
  const [ingredients, setIngredients] = useState<FridgeIngredient[]>([])
  const [fridgeModalOpen, setFridgeModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState('')
  const [formQuantity, setFormQuantity] = useState('')
  const [formUnit, setFormUnit] = useState('개')
  const [formExpiryDate, setFormExpiryDate] = useState('')

  const openAddModal = () => {
    setEditingId(null)
    setFormName('')
    setFormQuantity('1')
    setFormUnit('개')
    setFormExpiryDate('')
    setFridgeModalOpen(true)
  }

  const openEditModal = (item: FridgeIngredient) => {
    setEditingId(item.id)
    setFormName(item.name)
    setFormQuantity(item.quantity)
    setFormUnit(item.unit)
    setFormExpiryDate(item.expiryDate)
    setFridgeModalOpen(true)
  }

  const handleSaveIngredient = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = formName.trim()
    if (!trimmedName) return

    const itemData = {
      name: trimmedName,
      quantity: formQuantity.trim() || '1',
      unit: formUnit.trim() || '개',
      expiryDate: formExpiryDate,
    }

    if (editingId) {
      setIngredients((prev) =>
        prev.map((item) => (item.id === editingId ? { ...item, ...itemData } : item))
      )
      void updateSheetItem('fridge_items', editingId, itemData).catch(console.error)
    } else {
      const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setIngredients((prev) => [...prev, { id: newId, ...itemData }])
      void createSheetItem('fridge_items', { id: newId, ...itemData }).catch(console.error)
    }
    setFridgeModalOpen(false)
  }

  const handleDeleteIngredient = (id: string) => {
    setIngredients((prev) => prev.filter((item) => item.id !== id))
    void deleteSheetItem('fridge_items', id).catch(console.error)
  }

  const [fridgeSyncing, setFridgeSyncing] = useState(false)
  const handleLoadFridgeFromSheet = async () => {
    setFridgeSyncing(true)
    try {
      const rows = await fetchSheetItems<{
        id?: string
        name?: string
        quantity?: string | number
        unit?: string
        expiryDate?: string
      }>('fridge_items')
      setIngredients(
        rows
          .filter((r) => r.name)
          .map((r, idx) => ({
            id: String(r.id || `sheet-fridge-${idx}`),
            name: String(r.name || ''),
            quantity: String(r.quantity ?? '1'),
            unit: String(r.unit || '개'),
            expiryDate: r.expiryDate ? String(r.expiryDate).slice(0, 10) : '',
          }))
      )
    } catch (err) {
      console.error(err)
    } finally {
      setFridgeSyncing(false)
    }
  }

  useEffect(() => {
    void handleLoadFridgeFromSheet()
    void handleLoadWishlistFromSheet()
    void handleLoadCustomRecipesFromSheet()
  }, [])

  const handleSelect = (tab: MainTabKey) => {
    setActiveTab(tab)
    setMenuOpen(false)
  }

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      {/* 상단 고정 헤더 */}
      <header className="bg-background/95 border-border sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={() => handleSelect('my-fridge')}
            className="flex items-center gap-2 text-xl font-bold whitespace-nowrap cursor-pointer"
          >
            <img
              src="/image.png"
              alt="털어먹자 로고"
              className="size-8 rounded-lg object-cover"
            />
            <span>털어먹자</span>
          </button>

          {/* 우측 모바일 메뉴 버튼 (로그인·냉장고 열기 버튼 없음) */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-label="메뉴 열기"
              onClick={() => setMenuOpen((v) => !v)}
              className="border-border inline-flex size-9 items-center justify-center rounded-lg border cursor-pointer"
            >
              {menuOpen ? <XIcon className="size-4" /> : <MenuIcon className="size-4" />}
            </button>
          </div>
        </div>

        {/* 모바일 드롭다운 메뉴 */}
        {menuOpen && (
          <div className="bg-background border-border border-t px-4 py-2 lg:hidden">
            <div className="flex flex-col gap-1">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelect(tab.key)}
                  className={
                    activeTab === tab.key
                      ? 'bg-accent text-accent-foreground rounded-md px-3 py-2 text-left text-sm font-semibold'
                      : 'hover:bg-secondary rounded-md px-3 py-2 text-left text-sm'
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* 히어로 섹션 (5개 탭 위 배치) */}
      <section className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 pt-8 pb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
          남김없이 털어먹자!
        </h1>
        <p className="text-muted-foreground max-w-2xl text-sm sm:text-base">
          보유한 재료와 유통기한에 맞춘 레시피 추천부터 나만의 수제 레시피 관리까지 한곳에서 확인하세요.
        </p>
      </section>

      {/* 데스크톱(1024px 이상) 5개 탭 네비게이션 */}
      <div className="mx-auto hidden w-full max-w-5xl px-4 pb-6 lg:block">
        <nav
          aria-label="주요 메뉴"
          className="bg-card border-border flex items-center justify-center gap-1.5 rounded-2xl border p-2 shadow-xs"
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelect(tab.key)}
              className={
                activeTab === tab.key
                  ? `${btnPrimary} h-9 px-4`
                  : 'text-muted-foreground hover:text-primary hover:bg-secondary rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer'
              }
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* 모바일/태블릿 가로 스크롤 탭 바 (390px에서도 겹치거나 잘리지 않음) */}
      <div className="border-border bg-card mb-6 border-y lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2.5 no-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelect(tab.key)}
              className={
                activeTab === tab.key
                  ? 'bg-primary text-primary-foreground shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap'
                  : 'bg-secondary text-muted-foreground hover:text-foreground shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap'
              }
            >
              {tab.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* 5개 탭별 메인 콘텐츠 영역 (UI/레이아웃 전용) */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16">
        {activeTab === 'inventory-recipe' && (
          <section className="bg-card border-border rounded-2xl border p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <SparklesIcon className="text-primary size-5" />
                  재고 레시피 추천
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  내 냉장고에 있는 재료를 최대한 활용해 만들 수 있는 요리를 추천받습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={handleFetchInventoryRecipes}
                disabled={inventoryLoading}
                className={`${btnPrimary} disabled:opacity-60`}
              >
                <SparklesIcon className="size-4" />
                {inventoryLoading ? '레시피 추천 중...' : '재고 기반 추천 받기'}
              </button>
            </div>

            {inventoryError && (
              <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {inventoryError}
              </div>
            )}

            {inventoryLoading ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-14 text-center">
                <SparklesIcon className="text-primary mb-3 size-10 animate-pulse" />
                <p className="font-medium">AI가 냉장고 재료로 만들 수 있는 레시피를 찾고 있습니다...</p>
                <p className="text-muted-foreground mt-1 text-sm">잠시만 기다려 주세요.</p>
              </div>
            ) : inventoryRecipes.length === 0 ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-14 text-center">
                <ChefHatIcon className="text-muted-foreground/60 mb-3 size-10" />
                <p className="font-medium">아직 추천된 레시피가 없습니다</p>
                <p className="text-muted-foreground mt-1 max-w-md text-sm">
                  &lsquo;나의 냉장고&rsquo;에 재료를 먼저 추가한 뒤, 상단의 추천 버튼을 눌러 맞춤 레시피를 확인해 보세요.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {inventoryRecipes.map((recipe) => {
                  const saved = isWishlisted(recipe.title)
                  return (
                    <article
                      key={recipe.id}
                      className="border-border bg-background/60 flex flex-col justify-between gap-4 rounded-xl border p-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold">{recipe.title}</h3>
                          <span className="bg-secondary text-secondary-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                            {recipe.cookingTime}
                          </span>
                        </div>
                        <p className="text-muted-foreground text-sm">{recipe.summary}</p>

                        <div>
                          <p className="text-xs font-semibold text-primary">활용한 냉장고 재료</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {recipe.usedIngredients.map((ing) => (
                              <span
                                key={ing}
                                className="bg-accent text-accent-foreground rounded-md px-2 py-0.5 text-xs"
                              >
                                {ing}
                              </span>
                            ))}
                          </div>
                        </div>

                        {recipe.additionalIngredients.length > 0 && (
                          <div>
                            <p className="text-muted-foreground text-xs font-semibold">추가 재료/양념</p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                              {recipe.additionalIngredients.join(', ')}
                            </p>
                          </div>
                        )}

                        <div>
                          <p className="text-xs font-semibold">조리 순서</p>
                          <ol className="text-muted-foreground mt-1 list-inside list-decimal space-y-1 text-xs">
                            {recipe.steps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      </div>

                      <div className="border-border border-t pt-3">
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(recipe)}
                          className={
                            saved
                              ? `${btnPrimary} w-full`
                              : `${btnOutline} w-full`
                          }
                        >
                          <BookmarkIcon className="size-4" />
                          {saved ? '찜 완료 (찜 목록에 저장됨)' : '찜하기'}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'expiring-recipe' && (
          <section className="bg-card border-border rounded-2xl border p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <ClockIcon className="text-primary size-5" />
                  유통기한 임박 소진
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  유통기한이 얼마 남지 않은 재료를 우선으로 소진할 수 있는 레시피를 제안합니다.
                </p>
              </div>
              <button
                type="button"
                onClick={handleFetchExpiringRecipes}
                disabled={expiringLoading}
                className={`${btnPrimary} disabled:opacity-60`}
              >
                <ClockIcon className="size-4" />
                {expiringLoading ? '임박 레시피 추천 중...' : '임박 재료 소진 추천'}
              </button>
            </div>

            {expiringError && (
              <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {expiringError}
              </div>
            )}

            {expiringLoading ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-14 text-center">
                <ClockIcon className="text-primary mb-3 size-10 animate-pulse" />
                <p className="font-medium">AI가 유통기한 임박 재료를 우선 소진할 레시피를 찾고 있습니다...</p>
                <p className="text-muted-foreground mt-1 text-sm">잠시만 기다려 주세요.</p>
              </div>
            ) : expiringRecipes.length === 0 ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-14 text-center">
                <ClockIcon className="text-muted-foreground/60 mb-3 size-10" />
                <p className="font-medium">임박 재료 기반 추천 대기 중</p>
                <p className="text-muted-foreground mt-1 max-w-md text-sm">
                  냉장고에 유통기한 임박(D-3 이하) 재료가 있으면 우선 소진 레시피 카드가 이곳에 표시됩니다.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {expiringRecipes.map((recipe) => {
                  const saved = isWishlisted(recipe.title)
                  return (
                    <article
                      key={recipe.id}
                      className="border-border bg-background/60 flex flex-col justify-between gap-4 rounded-xl border p-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold">{recipe.title}</h3>
                          <span className="bg-secondary text-secondary-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                            {recipe.cookingTime}
                          </span>
                        </div>
                        <p className="text-muted-foreground text-sm">{recipe.summary}</p>

                        <div>
                          <p className="text-xs font-semibold text-primary">활용한 냉장고 재료</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {recipe.usedIngredients.map((ing) => (
                              <span
                                key={ing}
                                className="bg-accent text-accent-foreground rounded-md px-2 py-0.5 text-xs"
                              >
                                {ing}
                              </span>
                            ))}
                          </div>
                        </div>

                        {recipe.additionalIngredients.length > 0 && (
                          <div>
                            <p className="text-muted-foreground text-xs font-semibold">추가 재료/양념</p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                              {recipe.additionalIngredients.join(', ')}
                            </p>
                          </div>
                        )}

                        <div>
                          <p className="text-xs font-semibold">조리 순서</p>
                          <ol className="text-muted-foreground mt-1 list-inside list-decimal space-y-1 text-xs">
                            {recipe.steps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      </div>

                      <div className="border-border border-t pt-3">
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(recipe)}
                          className={
                            saved
                              ? `${btnPrimary} w-full`
                              : `${btnOutline} w-full`
                          }
                        >
                          <BookmarkIcon className="size-4" />
                          {saved ? '찜 완료 (찜 목록에 저장됨)' : '찜하기'}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'my-fridge' && (
          <section className="bg-card border-border rounded-2xl border p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <RefrigeratorIcon className="text-primary size-5" />
                  나의 냉장고
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  현재 보관 중인 식재료를 확인하고 추가, 수정, 삭제할 수 있습니다.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={openAddModal} className={btnPrimary}>
                  <PlusIcon className="size-4" />
                  재료 추가
                </button>
              </div>
            </div>

            {fridgeSyncing ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-16 text-center">
                <RefreshCwIcon className="text-primary mb-3 size-9 animate-spin" />
                <p className="text-base font-semibold">데이터를 불러오는 중</p>
              </div>
            ) : ingredients.length === 0 ? (
              /* 초기 빈 상태 (미리보기/샘플 카드 없음) */
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-16 text-center">
                <RefrigeratorIcon className="text-muted-foreground/60 mb-3 size-11" />
                <p className="text-base font-semibold">냉장고가 비어 있습니다</p>
                <p className="text-muted-foreground mt-1 max-w-sm text-sm">
                  보유한 식재료와 유통기한을 등록하면 맞춤 레시피를 추천받을 수 있습니다.
                </p>
                <button
                  type="button"
                  onClick={openAddModal}
                  className={`${btnOutline} mt-5`}
                >
                  <PlusIcon className="size-4" />
                  첫 번째 재료 등록하기
                </button>
              </div>
            ) : (
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ingredients.map((item) => {
                  const dday = getDdayInfo(item.expiryDate)
                  return (
                    <div
                      key={item.id}
                      className="border-border bg-background/60 flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold">{item.name}</h3>
                          <p className="text-muted-foreground mt-0.5 text-sm">
                            {item.quantity} {item.unit}
                          </p>
                        </div>
                        {dday ? (
                          <span
                            className={
                              dday.isExpired
                                ? 'bg-destructive text-destructive-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold'
                                : dday.isUrgent
                                  ? 'bg-primary text-primary-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold'
                                  : 'bg-secondary text-secondary-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium'
                            }
                          >
                            {dday.label}
                          </span>
                        ) : (
                          <span className="bg-muted text-muted-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs">
                            기한 미입력
                          </span>
                        )}
                      </div>

                      <div className="border-border flex items-center justify-between border-t pt-3">
                        <span className="text-muted-foreground text-xs">
                          {item.expiryDate ? `유통기한: ${item.expiryDate}` : '유통기한 없음'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`${item.name} 수정`}
                            className="text-muted-foreground hover:text-primary hover:bg-secondary rounded-md p-1.5 transition-colors cursor-pointer"
                          >
                            <PencilIcon className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIngredient(item.id)}
                            aria-label={`${item.name} 삭제`}
                            className="text-muted-foreground hover:text-destructive hover:bg-secondary rounded-md p-1.5 transition-colors cursor-pointer"
                          >
                            <Trash2Icon className="size-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'my-recipes' && (
          <section className="bg-card border-border rounded-2xl border p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <ChefHatIcon className="text-primary size-5" />
                  내 수제 레시피함
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  직접 작성하거나 찜 목록에서 수정해 승격한 나만의 레시피를 관리합니다.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={openNewRecipeModal} className={btnPrimary}>
                  <PlusIcon className="size-4" />
                  새 수제 레시피 작성
                </button>
              </div>
            </div>

            {customSyncing ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-16 text-center">
                <RefreshCwIcon className="text-primary mb-3 size-9 animate-spin" />
                <p className="text-base font-semibold">데이터를 불러오는 중</p>
              </div>
            ) : customRecipes.length === 0 ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-14 text-center">
                <ChefHatIcon className="text-muted-foreground/60 mb-3 size-10" />
                <p className="font-medium">저장된 수제 레시피가 없습니다</p>
                <p className="text-muted-foreground mt-1 max-w-md text-sm">
                  새 레시피를 직접 작성하거나, &lsquo;찜 목록&rsquo;에서 AI 추천 레시피를 수정해 수제 레시피로 승격해 보세요.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                <p className="text-muted-foreground text-xs">
                  카드를 꾹 눌러 드래그하면 레시피 순서를 자유롭게 바꿀 수 있습니다.
                </p>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {customRecipes.map((recipe, index) => (
                    <article
                      key={recipe.id}
                      draggable
                      onDragStart={() => setDraggedRecipeIndex(index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleRecipeDrop(index)}
                      onDragEnd={() => setDraggedRecipeIndex(null)}
                      className={`border-border bg-background/60 flex cursor-grab flex-col justify-between gap-4 rounded-xl border p-5 transition-all active:cursor-grabbing ${
                        draggedRecipeIndex === index ? 'opacity-50 ring-2 ring-primary' : ''
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <GripVerticalIcon className="text-muted-foreground size-4 shrink-0" />
                            <h3 className="text-base font-bold">{recipe.title}</h3>
                          </div>
                          <span className="bg-secondary text-secondary-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                            {recipe.cookingTime}
                          </span>
                        </div>

                        {recipe.ingredients && (
                          <div>
                            <p className="text-xs font-semibold text-primary">필요한 재료</p>
                            <p className="text-muted-foreground mt-0.5 whitespace-pre-line text-xs">
                              {recipe.ingredients}
                            </p>
                          </div>
                        )}

                        {recipe.steps && (
                          <div>
                            <p className="text-xs font-semibold">조리 방법</p>
                            <p className="text-muted-foreground mt-0.5 whitespace-pre-line text-xs">
                              {recipe.steps}
                            </p>
                          </div>
                        )}

                        {recipe.memo && (
                          <div className="bg-accent/50 rounded-lg p-2.5">
                            <p className="text-accent-foreground text-xs font-semibold">기타 메모</p>
                            <p className="text-accent-foreground/90 mt-0.5 whitespace-pre-line text-xs">
                              {recipe.memo}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="border-border flex items-center justify-end gap-1 border-t pt-3">
                        <button
                          type="button"
                          onClick={() => openEditRecipeModal(recipe)}
                          aria-label={`${recipe.title} 수정`}
                          className="text-muted-foreground hover:text-primary hover:bg-secondary rounded-md p-1.5 transition-colors cursor-pointer"
                        >
                          <PencilIcon className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomRecipe(recipe.id)}
                          aria-label={`${recipe.title} 삭제`}
                          className="text-muted-foreground hover:text-destructive hover:bg-secondary rounded-md p-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2Icon className="size-4" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {activeTab === 'wishlist' && (
          <section className="bg-card border-border rounded-2xl border p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <BookmarkIcon className="text-primary size-5" />
                  찜 목록
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  AI가 추천한 레시피를 보관하고, 내 입맛에 맞게 수정해 저장하거나 수제 레시피함으로 이동할 수 있습니다.
                </p>
              </div>
            </div>

            {wishlistSyncing ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-16 text-center">
                <RefreshCwIcon className="text-primary mb-3 size-9 animate-spin" />
                <p className="text-base font-semibold">데이터를 불러오는 중</p>
              </div>
            ) : wishlist.length === 0 ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-14 text-center">
                <BookmarkIcon className="text-muted-foreground/60 mb-3 size-10" />
                <p className="font-medium">찜한 AI 추천 레시피가 없습니다</p>
                <p className="text-muted-foreground mt-1 max-w-md text-sm">
                  추천받은 레시피를 찜해 두면 이곳에 모이며, 언제든 수정해 저장하거나 내 수제 레시피함으로 이동할 수 있습니다.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {wishlist.map((recipe) => (
                  <article
                    key={recipe.id}
                    className="border-border bg-background/60 flex flex-col justify-between gap-4 rounded-xl border p-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold">{recipe.title}</h3>
                        <span className="bg-secondary text-secondary-foreground shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium">
                          {recipe.cookingTime}
                        </span>
                      </div>
                      <p className="text-muted-foreground text-sm">{recipe.summary}</p>
                      <div className="flex flex-wrap gap-1">
                        {recipe.usedIngredients.map((ing) => (
                          <span
                            key={ing}
                            className="bg-accent text-accent-foreground rounded-md px-2 py-0.5 text-xs"
                          >
                            {ing}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="border-border flex items-center gap-2 border-t pt-3">
                      <button
                        type="button"
                        onClick={() => openWishlistEditModal(recipe)}
                        className={`${btnPrimary} flex-1 text-xs`}
                      >
                        <PencilIcon className="size-3.5" />
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleWishlist(recipe)}
                        aria-label={`${recipe.title} 찜 해제`}
                        className="text-muted-foreground hover:text-destructive hover:bg-secondary rounded-lg p-2 transition-colors cursor-pointer"
                      >
                        <Trash2Icon className="size-4" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* 푸터 */}
      <footer className="border-border bg-card/80 border-t backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-6 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2">
            <img
              src="/image.png"
              alt="털어먹자 로고"
              className="size-6 rounded-md object-cover"
            />
            <span className="text-sm font-semibold tracking-tight">
              털어먹자 <span className="text-muted-foreground font-normal">by hyeyeonmin</span>
            </span>
          </div>
          <p className="text-muted-foreground text-xs">
            자취생들을 위한 재료 소진 서비스를 이용해보세요.
          </p>
        </div>
      </footer>

      {/* 찜 목록 레시피 수정 모달 */}
      {wishlistEditOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wishlist-edit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleWishlistEditComplete}
            className="bg-card border-border max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h3 id="wishlist-edit-modal-title" className="text-lg font-bold">
                  찜한 레시피 수정
                </h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  내용을 수정한 뒤 완료 버튼을 누르면 저장 위치를 선택할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                aria-label="모달 닫기"
                onClick={() => {
                  setWishlistEditOpen(false)
                  setWishlistChoiceOpen(false)
                }}
                className="text-muted-foreground hover:text-foreground rounded-lg p-1 cursor-pointer"
              >
                <XIcon className="size-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  레시피 제목 <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={wishTitle}
                  onChange={(e) => setWishTitle(e.target.value)}
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">소요 시간</label>
                <input
                  type="text"
                  value={wishCookingTime}
                  onChange={(e) => setWishCookingTime(e.target.value)}
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">재료 목록 (쉼표로 구분)</label>
                <textarea
                  rows={3}
                  value={wishIngredients}
                  onChange={(e) => setWishIngredients(e.target.value)}
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">조리 순서</label>
                <textarea
                  rows={4}
                  value={wishSteps}
                  onChange={(e) => setWishSteps(e.target.value)}
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => {
                  setWishlistEditOpen(false)
                  setWishlistChoiceOpen(false)
                }}
                className={btnOutline}
              >
                취소
              </button>
              <button type="submit" className={btnPrimary}>
                완료
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 완료 후 저장 위치 선택 모달 */}
      {wishlistChoiceOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wishlist-choice-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="bg-card border-border w-full max-w-sm rounded-2xl border p-6 shadow-2xl">
            <h3 id="wishlist-choice-modal-title" className="text-base font-bold">
              수정된 레시피를 어디에 저장할까요?
            </h3>
            <p className="text-muted-foreground mt-1.5 text-sm">
              수제 레시피함으로 이동하거나, 찜 목록에 수정된 내용으로 저장할 수 있습니다.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleMoveToCustomRecipes}
                className={`${btnPrimary} w-full`}
              >
                수제 레시피함으로 이동
              </button>
              <button
                type="button"
                onClick={handleSaveToWishlist}
                className={`${btnOutline} w-full`}
              >
                찜 목록에 저장
              </button>
              <button
                type="button"
                onClick={() => setWishlistChoiceOpen(false)}
                className="text-muted-foreground hover:text-foreground mt-1 py-1.5 text-xs cursor-pointer"
              >
                이전으로 돌아가기
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 나의 냉장고 재료 추가/수정 모달 */}
      {fridgeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fridge-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleSaveIngredient}
            className="bg-card border-border w-full max-w-md rounded-2xl border p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h3 id="fridge-modal-title" className="text-lg font-bold">
                  {editingId ? '식재료 수정' : '식재료 추가'}
                </h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  재료 이름, 수량, 단위, 유통기한을 입력하세요.
                </p>
              </div>
              <button
                type="button"
                aria-label="모달 닫기"
                onClick={() => setFridgeModalOpen(false)}
                className="text-muted-foreground hover:text-foreground rounded-lg p-1 cursor-pointer"
              >
                <XIcon className="size-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  식재료 이름 <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="예: 대파, 계란, 두부"
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">수량</label>
                  <input
                    type="text"
                    value={formQuantity}
                    onChange={(e) => setFormQuantity(e.target.value)}
                    placeholder="예: 2, 300"
                    className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">단위</label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    {unitOptions.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">유통기한</label>
                <input
                  type="date"
                  value={formExpiryDate}
                  onChange={(e) => setFormExpiryDate(e.target.value)}
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setFridgeModalOpen(false)}
                className={btnOutline}
              >
                취소
              </button>
              <button type="submit" className={btnPrimary}>
                {editingId ? '수정 완료' : '추가하기'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* 내 수제 레시피함 작성/수정 모달 */}
      {recipeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-recipe-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleSaveCustomRecipe}
            className="bg-card border-border max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h3 id="custom-recipe-modal-title" className="text-lg font-bold">
                  {editingRecipeId ? '수제 레시피 수정' : '새 수제 레시피 작성'}
                </h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  나만의 레시피 제목, 필요한 재료, 소요 시간, 조리 방법, 메모를 기록하세요.
                </p>
              </div>
              <button
                type="button"
                aria-label="모달 닫기"
                onClick={() => setRecipeModalOpen(false)}
                className="text-muted-foreground hover:text-foreground rounded-lg p-1 cursor-pointer"
              >
                <XIcon className="size-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  레시피 제목 <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={recipeTitle}
                  onChange={(e) => setRecipeTitle(e.target.value)}
                  placeholder="예: 우리집 특제 떡볶이"
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">소요 시간</label>
                <input
                  type="text"
                  value={recipeCookingTime}
                  onChange={(e) => setRecipeCookingTime(e.target.value)}
                  placeholder="예: 20분"
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">필요한 재료</label>
                <textarea
                  rows={3}
                  value={recipeIngredients}
                  onChange={(e) => setRecipeIngredients(e.target.value)}
                  placeholder="예: 떡 300g, 어묵 2장, 고추장 2큰술"
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">조리 방법</label>
                <textarea
                  rows={4}
                  value={recipeSteps}
                  onChange={(e) => setRecipeSteps(e.target.value)}
                  placeholder="1. 물을 끓이고 양념을 풉니다.&#10;2. 떡과 어묵을 넣고 5분간 끓입니다."
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">기타 메모</label>
                <textarea
                  rows={2}
                  value={recipeMemo}
                  onChange={(e) => setRecipeMemo(e.target.value)}
                  placeholder="예: 마지막에 치즈를 올리면 더 맛있음"
                  className="border-border bg-background w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setRecipeModalOpen(false)}
                className={btnOutline}
              >
                취소
              </button>
              <button type="submit" className={btnPrimary}>
                {editingRecipeId ? '수정 완료' : '저장'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
