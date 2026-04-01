import React, { useRef, useState, useCallback } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import TextStyle from '@tiptap/extension-text-style'
import FontFamily from '@tiptap/extension-font-family'
import Underline from '@tiptap/extension-underline'
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  List, ListOrdered, AlignLeft, AlignCenter, AlignRight,
  Link as LinkIcon, Image as ImageIcon, Undo, Redo,
  Heading1, Heading2, Quote, Code, Minus
} from 'lucide-react'

const MenuBar = ({ editor, onImageUpload, imageBusy }) => {
  if (!editor) return null

  const addLink = useCallback(() => {
    const url = window.prompt('请输入链接地址:')
    if (url) {
      editor.chain().focus().setLink({ href: url, target: '_blank' }).run()
    }
  }, [editor])

  const addImage = useCallback(() => {
    const url = window.prompt('请输入图片地址:')
    if (url) {
      editor.chain().focus().setImage({ src: url }).run()
    }
  }, [editor])

  const handleFileUpload = useCallback(async (e) => {
    const file = e.target.files?.[0]
    if (file && onImageUpload) {
      await onImageUpload(file)
    }
    e.target.value = ''
  }, [onImageUpload])

  return (
    <div className="rich-text-toolbar" style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: 4,
      padding: '8px',
      borderBottom: '1px solid var(--color-border)',
      background: 'var(--color-surface)',
      borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
      alignItems: 'center'
    }}>
      {/* 标题 */}
      <button
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={editor.isActive('heading', { level: 1 }) ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="标题 1"
      >
        <Heading1 size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={editor.isActive('heading', { level: 2 }) ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="标题 2"
      >
        <Heading2 size={16} />
      </button>

      <div style={dividerStyle} />

      {/* 文本格式 */}
      <button
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={editor.isActive('bold') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="粗体"
      >
        <Bold size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={editor.isActive('italic') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="斜体"
      >
        <Italic size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={editor.isActive('underline') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="下划线"
      >
        <UnderlineIcon size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={editor.isActive('strike') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="删除线"
      >
        <Strikethrough size={16} />
      </button>

      <div style={dividerStyle} />

      {/* 对齐方式 */}
      <button
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
        className={editor.isActive({ textAlign: 'left' }) ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="左对齐"
      >
        <AlignLeft size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
        className={editor.isActive({ textAlign: 'center' }) ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="居中"
      >
        <AlignCenter size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
        className={editor.isActive({ textAlign: 'right' }) ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="右对齐"
      >
        <AlignRight size={16} />
      </button>

      <div style={dividerStyle} />

      {/* 列表 */}
      <button
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={editor.isActive('bulletList') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="无序列表"
      >
        <List size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={editor.isActive('orderedList') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="有序列表"
      >
        <ListOrdered size={16} />
      </button>

      <div style={dividerStyle} />

      {/* 插入 */}
      <button
        onClick={addLink}
        className={editor.isActive('link') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="插入链接"
      >
        <LinkIcon size={16} />
      </button>
      <label style={{...toolbarBtnStyle, cursor: 'pointer'}} title="上传图片">
        <ImageIcon size={16} />
        <input
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          disabled={imageBusy}
          style={{ display: 'none' }}
        />
      </label>
      <button
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        style={toolbarBtnStyle}
        title="分割线"
      >
        <Minus size={16} />
      </button>

      <div style={dividerStyle} />

      {/* 代码 */}
      <button
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={editor.isActive('codeBlock') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="代码块"
      >
        <Code size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={editor.isActive('blockquote') ? 'is-active' : ''}
        style={toolbarBtnStyle}
        title="引用"
      >
        <Quote size={16} />
      </button>

      <div style={dividerStyle} />

      {/* 撤销/重做 */}
      <button
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        style={{...toolbarBtnStyle, opacity: !editor.can().undo() ? 0.4 : 1}}
        title="撤销"
      >
        <Undo size={16} />
      </button>
      <button
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        style={{...toolbarBtnStyle, opacity: !editor.can().redo() ? 0.4 : 1}}
        title="重做"
      >
        <Redo size={16} />
      </button>
    </div>
  )
}

const toolbarBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '6px',
  border: '1px solid transparent',
  borderRadius: 'var(--radius-sm)',
  background: 'transparent',
  color: 'var(--color-text)',
  cursor: 'pointer',
  transition: 'all var(--transition-fast)',
  minWidth: '32px',
  minHeight: '32px'
}

const dividerStyle = {
  width: '1px',
  height: '24px',
  background: 'var(--color-border)',
  margin: '0 4px'
}

const RichTextEditor = ({ value, onChange, placeholder, onPasteImage, imageBusy }) => {
  const fileInputRef = useRef(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        bulletList: {
          keepMarks: true,
          keepAttributes: false,
        },
        orderedList: {
          keepMarks: true,
          keepAttributes: false,
        },
      }),
      Image.configure({
        HTMLAttributes: {
          class: 'rich-text-image',
        },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      TextStyle,
      FontFamily,
      Underline,
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML())
    },
    editorProps: {
      attributes: {
        class: 'rich-text-editor',
        style: `
          flex: 1;
          padding: 16px;
          outline: none;
          overflow-y: auto;
          font-size: 1rem;
          line-height: 1.7;
          color: var(--color-text);
        `,
      },
      handlePaste: (view, event) => {
        const items = Array.from(event.clipboardData?.items || [])
        const imageItem = items.find(item => item.type.startsWith('image/'))
        if (imageItem && onPasteImage) {
          event.preventDefault()
          const file = imageItem.getAsFile()
          onPasteImage(file)
          return true
        }
        return false
      },
      handleDrop: (view, event) => {
        const items = Array.from(event.dataTransfer?.items || [])
        const imageItem = items.find(item => item.type.startsWith('image/'))
        if (imageItem && onPasteImage) {
          event.preventDefault()
          const file = imageItem.getAsFile()
          onPasteImage(file)
          return true
        }
        return false
      },
    },
  })

  // 插入图片（从外部调用）
  React.useImperativeHandle(
    React.useRef().current,
    () => ({
      insertImage: (src, alt = '图片') => {
        if (editor) {
          editor.chain().focus().setImage({ src, alt }).run()
        }
      },
    }),
    [editor]
  )

  return (
    <div
      className="rich-text-editor-container"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        flex: 1,
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        background: 'var(--color-background)',
        overflow: 'hidden'
      }}
    >
      <MenuBar editor={editor} onImageUpload={onPasteImage} imageBusy={imageBusy} />
      <EditorContent editor={editor} style={{ flex: 1, overflow: 'hidden' }} />
      {!value && (
        <div
          style={{
            position: 'absolute',
            top: '80px',
            left: '16px',
            color: 'var(--color-text-muted)',
            pointerEvents: 'none',
            fontSize: '0.9rem'
          }}
        >
          {placeholder || '开始记录你的想法...'}
        </div>
      )}
    </div>
  )
}

export default RichTextEditor
