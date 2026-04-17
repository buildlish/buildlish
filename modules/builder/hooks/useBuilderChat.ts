import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import type { Conversation, ContextItem, Message, Provider, Artifact, MetadataModel, MetadataModule, MetadataApp } from '../types/builder'

const CONTEXT_LIMIT = 20

export function useBuilderChat(token: string) {
  // State
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [providers, setProviders] = useState<Provider[]>([])
  const [selectedProviderId, setSelectedProviderId] = useState<string>('')
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamContent, setStreamContent] = useState('')
  const [artifacts, setArtifacts] = useState<Artifact[]>([])
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [isDeploying, setIsDeploying] = useState(false)
  const [deployStatus, setDeployStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [editingConvId, setEditingConvId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [metadata, setMetadata] = useState<{ models: MetadataModel[]; modules: MetadataModule[]; apps: MetadataApp[] }>({ models: [], modules: [], apps: [] })
  const [showContextPicker, setShowContextPicker] = useState(false)
  const [contextSearch, setContextSearch] = useState('')
  const [contextTab, setContextTab] = useState<'models' | 'modules' | 'apps'>('models')
  const [selectedContext, setSelectedContext] = useState<ContextItem[]>([])
  const [activeArtifactIndex, setActiveArtifactIndex] = useState<number>(0)
  const [showProviderPicker, setShowProviderPicker] = useState(false)
  const [showConvPicker, setShowConvPicker] = useState(false)
  const [rightTab, setRightTab] = useState<'preview' | 'code'>('code')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Computed
  const activeConv = useMemo(
    () => conversations.find(c => c.id === activeConvId),
    [conversations, activeConvId]
  )

  const selectedProvider = useMemo(
    () => providers.find(p => p.id === selectedProviderId),
    [providers, selectedProviderId]
  )

  const filteredContextItems = useMemo(() => {
    const q = contextSearch.toLowerCase()
    if (contextTab === 'models') {
      const filtered = metadata.models
        .filter(m => !q || m.className.toLowerCase().includes(q) || m.tableName.toLowerCase().includes(q))
      return { items: filtered.slice(0, CONTEXT_LIMIT), total: filtered.length }
    }
    if (contextTab === 'modules') {
      const filtered = metadata.modules
        .filter(m => !q || m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q))
      return { items: filtered.slice(0, CONTEXT_LIMIT), total: filtered.length }
    }
    const filtered = (metadata.apps as MetadataApp[])
      .filter(a => !q || a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q))
    return { items: filtered.slice(0, CONTEXT_LIMIT), total: filtered.length }
  }, [metadata, contextTab, contextSearch])

  const tabCounts = useMemo(() => ({
    models: metadata.models.length,
    modules: metadata.modules.length,
    apps: (metadata.apps as MetadataApp[]).length,
  }), [metadata])

  const artifactTypeCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const a of artifacts) {
      counts[a.type] = (counts[a.type] || 0) + 1
    }
    return counts
  }, [artifacts])

  // Data fetching
  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/builder_conversations?limit=50&sort=-created_at', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      setConversations(data.data || [])
    } catch (e) { console.warn('Failed to fetch conversations:', e) }
  }, [token])

  const fetchProviders = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/builder_providers?limit=20', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      setProviders(data.data || [])
      const defaultProvider = data.data?.find((p: Provider) => p.isDefault)
      if (defaultProvider) setSelectedProviderId(defaultProvider.id)
    } catch (e) { console.warn('Failed to fetch providers:', e) }
  }, [token])

  const fetchMetadata = useCallback(async () => {
    try {
      const res = await fetch('/api/builder/metadata', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) setMetadata(data.data)
    } catch (e) { console.warn('Failed to fetch metadata:', e) }
  }, [token])

  const loadConversationData = useCallback(async (convId: string) => {
    setArtifacts([])

    let loadedMessages: Message[] = []
    try {
      const domain = JSON.stringify([['conversationId', '=', convId]])
      const res = await fetch(`/api/v1/builder_messages?domain=${encodeURIComponent(domain)}&limit=100&sort=sequence`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      loadedMessages = (data.data || []).filter((m: Message) => m.role !== 'tool')
      setMessages(loadedMessages)
    } catch (e) { console.warn('Failed to fetch messages:', e) }

    let artifactsLoaded = false
    try {
      const res = await fetch(`/api/builder/conversations/${convId}/artifacts`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        const arts = (data.data || []).map((a: any) => ({
          type: a.artifactType || a.type || 'file',
          name: a.name,
          filePath: a.filePath,
          content: a.content || '',
          language: a.language || 'typescript',
        }))
        if (arts.length > 0) {
          setArtifacts(arts)
          artifactsLoaded = true
        }
      }
    } catch { /* fallback below */ }

    if (!artifactsLoaded && loadedMessages.length > 0) {
      const msgArtifacts: Artifact[] = []
      const seen = new Set<string>()
      for (const msg of loadedMessages) {
        if (msg.artifacts?.length) {
          for (const a of msg.artifacts) {
            if (!seen.has(a.filePath)) {
              seen.add(a.filePath)
              msgArtifacts.push({
                type: a.type || a.artifactType || 'file',
                name: a.name,
                filePath: a.filePath,
                content: a.content || '',
                language: a.language || 'typescript',
              })
            }
          }
        }
      }
      if (msgArtifacts.length > 0) setArtifacts(msgArtifacts)
    }
  }, [token])

  // Effects
  useEffect(() => {
    fetchConversations()
    fetchProviders()
    fetchMetadata()
  }, [fetchConversations, fetchProviders, fetchMetadata])

  useEffect(() => {
    if (activeConvId) {
      loadConversationData(activeConvId)
    } else {
      setArtifacts([])
      setMessages([])
    }
  }, [activeConvId, loadConversationData])

  useEffect(() => {
    requestAnimationFrame(() => {
      const el = scrollAreaRef.current
      if (el) el.scrollTop = el.scrollHeight
    })
  }, [messages, streamContent])

  useEffect(() => {
    const el = textareaRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = Math.min(el.scrollHeight, 160) + 'px'
    }
  }, [input])

  // Actions
  const createConversation = async () => {
    try {
      const res = await fetch('/api/builder/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: 'New Module', providerId: selectedProviderId || undefined }),
      })
      const data = await res.json()
      if (data.success) {
        setActiveConvId(data.data.id)
        setMessages([])
        setArtifacts([])
        setDeployStatus(null)
        setActiveArtifactIndex(0)
        await fetchConversations()
      }
    } catch (e) { console.warn('Failed to create conversation:', e) }
  }

  const buildContextBlock = (items: ContextItem[]): string => {
    if (items.length === 0) return ''
    let block = '--- ATTACHED CONTEXT ---\n'
    for (const ctx of items) {
      if (ctx.type === 'model') {
        const m = ctx.data as MetadataModel
        block += `\nModel: ${m.className} (table: ${m.tableName})\nFields:\n`
        for (const f of m.fields) {
          block += `  - ${f.name}: ${f.type}${f.required ? ' (required)' : ''}${f.reference ? ` → ${f.reference.table}` : ''}${f.enum ? ` [${f.enum.join(', ')}]` : ''}\n`
        }
      } else if (ctx.type === 'module') {
        const mod = ctx.data as MetadataModule
        block += `\nModule: ${mod.name} (code: ${mod.code})${mod.description ? ' — ' + mod.description : ''}\n`
      } else if (ctx.type === 'app') {
        block += `\nApp: ${ctx.data.name} (code: ${ctx.data.code})\n`
      }
    }
    block += '--- END CONTEXT ---\n\n'
    return block
  }

  const sendMessage = async (overrideMessage?: string) => {
    const msg = overrideMessage || input.trim()
    if (!msg || !activeConvId || isStreaming) return

    const attachedCtx = [...selectedContext]
    const contextBlock = buildContextBlock(attachedCtx)
    const fullMessage = contextBlock + msg

    setInput('')
    setSelectedContext([])
    setShowContextPicker(false)
    setMessages(prev => [...prev, { role: 'user', content: msg, attachedContext: attachedCtx.length > 0 ? attachedCtx : undefined }])
    setIsStreaming(true)
    setStreamContent('')
    setDeployStatus(null)

    try {
      const res = await fetch('/api/builder/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId: activeConvId, message: fullMessage, providerId: selectedProviderId || undefined }),
      })

      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || 'Failed to send message')
      }

      const reader = res.body?.getReader()
      if (!reader) throw new Error('No response body')

      const decoder = new TextDecoder()
      let buffer = ''
      let accumulated = ''
      const streamArtifacts: Artifact[] = []

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6).trim()
          if (jsonStr === '[DONE]') continue
          if (!jsonStr) continue

          try {
            const chunk = JSON.parse(jsonStr)
            if (chunk.type === 'text' && chunk.content) {
              accumulated += chunk.content
              setStreamContent(accumulated)
            }
            if (chunk.artifacts) {
              const newArts = chunk.artifacts.map((a: any) => ({
                type: a.type || a.artifactType || 'file',
                name: a.name,
                filePath: a.filePath,
                content: a.content || '',
                language: a.language || 'typescript',
              }))
              streamArtifacts.push(...newArts)
              setArtifacts(prev => [...prev, ...newArts])
            }
          } catch (e) { console.warn('Failed to parse SSE chunk:', e) }
        }
      }

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: accumulated,
        artifacts: streamArtifacts.length > 0 ? streamArtifacts : undefined,
      }])
      setStreamContent('')
      await fetchConversations()
    } catch (error: any) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${error.message}` }])
      setStreamContent('')
    } finally {
      setIsStreaming(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const copyToClipboard = async (content: string, index: number) => {
    await navigator.clipboard.writeText(content)
    setCopiedIndex(index)
    setTimeout(() => setCopiedIndex(null), 2000)
  }

  const deleteConversation = async (convId: string) => {
    try {
      const res = await fetch(`/api/builder/conversations/${convId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        if (activeConvId === convId) { setActiveConvId(null); setMessages([]); setArtifacts([]) }
        await fetchConversations()
      }
    } catch (e) { console.warn('Failed to delete conversation:', e) }
    setMenuOpenId(null)
  }

  const renameConversation = async (convId: string) => {
    if (!editingTitle.trim()) { setEditingConvId(null); return }
    try {
      await fetch(`/api/builder/conversations/${convId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: editingTitle.trim() }),
      })
      await fetchConversations()
    } catch (e) { console.warn('Failed to rename conversation:', e) }
    setEditingConvId(null)
  }

  const startRename = (conv: Conversation) => {
    setEditingConvId(conv.id)
    setEditingTitle(conv.title)
    setMenuOpenId(null)
  }

  const addContextItem = (type: ContextItem['type'], name: string, data: any) => {
    setSelectedContext(prev => {
      if (prev.some(c => c.type === type && c.name === name)) return prev
      return [...prev, { type, name, data }]
    })
    setShowContextPicker(false)
    setContextSearch('')
    textareaRef.current?.focus()
  }

  const removeContextItem = (type: ContextItem['type'], name: string) => {
    setSelectedContext(prev => prev.filter(c => !(c.type === type && c.name === name)))
  }

  const deployModule = async () => {
    if (!activeConvId || isDeploying) return
    setIsDeploying(true)
    setDeployStatus(null)
    try {
      const res = await fetch(`/api/builder/conversations/${activeConvId}/deploy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setDeployStatus({ type: 'success', message: 'Module deployed successfully! Reload the page to see it.' })
      } else {
        setDeployStatus({ type: 'error', message: data.error || 'Deployment failed' })
      }
    } catch (error: any) {
      setDeployStatus({ type: 'error', message: error.message || 'Deployment failed' })
    } finally {
      setIsDeploying(false)
    }
  }

  const selectConversation = (conv: Conversation) => {
    setActiveConvId(conv.id)
    setArtifacts([])
    setMenuOpenId(null)
    setDeployStatus(null)
    setActiveArtifactIndex(0)
    setShowConvPicker(false)
  }

  return {
    // State
    conversations, activeConvId, messages, providers, selectedProviderId,
    input, isStreaming, streamContent, artifacts, copiedIndex,
    isDeploying, deployStatus, editingConvId, editingTitle, menuOpenId,
    metadata, showContextPicker, contextSearch, contextTab, selectedContext,
    activeArtifactIndex, showProviderPicker, showConvPicker, rightTab,
    // Computed
    activeConv, selectedProvider, filteredContextItems, tabCounts, artifactTypeCounts,
    // Refs
    messagesEndRef, scrollAreaRef, textareaRef,
    // Setters
    setInput, setSelectedProviderId, setShowProviderPicker, setShowConvPicker,
    setShowContextPicker, setContextSearch, setContextTab, setActiveArtifactIndex,
    setRightTab, setMenuOpenId, setEditingConvId, setEditingTitle,
    // Actions
    createConversation, sendMessage, handleKeyDown, copyToClipboard,
    deleteConversation, renameConversation, startRename,
    addContextItem, removeContextItem, deployModule, selectConversation,
  }
}

export type BuilderChatState = ReturnType<typeof useBuilderChat>
