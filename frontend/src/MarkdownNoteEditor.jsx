import React, { forwardRef, useImperativeHandle } from 'react'
import MDEditor from '@uiw/react-md-editor'

const MarkdownNoteEditor = forwardRef(function MarkdownNoteEditor(
  {
    value,
    onChange,
    placeholder = '开始用 Markdown 记录您的灵感...',
    disabled = false,
    onPasteImage,
    imageBusy = false,
  },
  ref,
) {
  useImperativeHandle(ref, () => ({
    insertImage: (src, alt = '图片') => {
      const markdownImage = `![${alt}](${src})\n`
      onChange(value ? `${value}\n${markdownImage}` : markdownImage)
    },
    getHTML: () => value, // 依然通过这里将纯粹的内容暴露出去
  }), [onChange, value])

  const handleDrop = async (e) => {
    if (disabled || imageBusy) return
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      const file = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('image/'))
      if (file) {
        e.preventDefault()
        onPasteImage?.(file)
      }
    }
  }

  const handlePaste = async (e) => {
    if (disabled || imageBusy) return
    if (e.clipboardData?.files && e.clipboardData.files.length > 0) {
      const file = Array.from(e.clipboardData.files).find(f => f.type.startsWith('image/'))
      if (file) {
        e.preventDefault()
        onPasteImage?.(file)
      }
    }
  }

  return (
    <div className="md-editor-shell" style={{ height: '100%', flex: 1, display: 'flex', flexDirection: 'column' }}
         onDrop={handleDrop} onPasteCapture={handlePaste}>
      <MDEditor
        value={value}
        onChange={(val) => onChange(val || '')}
        preview="live"
        height="100%"
        visiableDragbar={false}
        textareaProps={{
          placeholder: placeholder,
          disabled: disabled || imageBusy
        }}
        style={{ flex: 1, boxShadow: 'none', border: 'none', background: 'transparent' }}
      />
    </div>
  )
})

export default MarkdownNoteEditor
