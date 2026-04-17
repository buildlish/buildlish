export interface UploadResult {
  url: string
  name: string
  size: number
  mimetype: string
}

export async function uploadFile(file: File, folder: string, token?: string): Promise<UploadResult> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('folder', folder)

  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch('/api/upload', {
    method: 'POST',
    headers,
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Upload failed' }))
    throw new Error(err.error || 'Upload failed')
  }

  const json = await res.json()
  return json.data
}

export async function uploadFiles(files: File[], folder: string, token?: string): Promise<UploadResult[]> {
  const formData = new FormData()
  files.forEach(f => formData.append('files', f))
  formData.append('folder', folder)

  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch('/api/upload/multi', {
    method: 'POST',
    headers,
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Upload failed' }))
    throw new Error(err.error || 'Upload failed')
  }

  const json = await res.json()
  return json.data
}

export async function deleteFile(filePath: string, token?: string): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`

  await fetch('/api/upload', {
    method: 'DELETE',
    headers,
    body: JSON.stringify({ path: filePath }),
  })
}
