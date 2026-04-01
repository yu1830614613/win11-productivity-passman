import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-react'

export const WangEditorToolbar = ({ editor, extraControls }) => {
  const toolbarConfig = {
    excludeKeys: [
      'group-video', 'insertVideo', 'uploadVideo', 'codeBlock', 'fullScreen'
    ]
  }

  return (
    <div className="min-h-[56px] py-1 border-b border-outline-variant/10 flex items-center px-8 shrink-0 relative z-20 w-full bg-surface-container-lowest">
      <style>{`
        .w-e-toolbar { background-color: transparent !important; border: none !important; padding: 0 !important; }
        .w-e-bar-item button { color: var(--color-on-surface-variant) !important; padding: 8px !important; border-radius: 8px !important; }
        .w-e-bar-item button:hover { background-color: rgba(var(--color-surface-container-low-rgb), 1) !important; }
        .w-e-bar-divider { background-color: rgba(var(--color-outline-variant-rgb), 0.2) !important; }
      `}</style>
      
      <div className="flex-1 overflow-visible relative z-30" style={{ minWidth: 0 }}>
        <Toolbar
          editor={editor}
          defaultConfig={toolbarConfig}
          mode="default"
        />
      </div>
      
      {extraControls && (
        <div className="flex items-center gap-2 shrink-0 ml-4">
          {extraControls}
        </div>
      )}
    </div>
  )
}


export const WangEditorArea = forwardRef(function WangEditorArea(
  {
    editor,
    setEditor,
    value,
    onChange,
    placeholder = '开始无界书写...',
    disabled = false,
    onPasteImage,
    imageBusy = false,
  },
  ref
) {
  // 用 ref 保存最新的 onPasteImage，确保 WangEditor customUpload 闭包始终能拿到最新版本
  // WangEditor 的 defaultConfig 只在 editor 创建时读取一次，所以直接传 prop 会捕获旧值
  const onPasteImageRef = useRef(onPasteImage)
  useEffect(() => { onPasteImageRef.current = onPasteImage }, [onPasteImage])

  useImperativeHandle(ref, () => ({
    insertImage: (src, alt = '图片') => {
      if (editor) {
        editor.insertNode({
          type: 'image',
          src: src,
          alt: alt,
          href: '',
          style: {},
          children: [{ text: '' }]
        })
      }
    },
    getHTML: () => value,
  }), [onChange, value, editor])

  // editorConfig 只在首次创建时被 WangEditor 读取，必须通过 ref 间接调用最新的 onPasteImage
  const editorConfig = {
    placeholder,
    readOnly: disabled || imageBusy,
    autoFocus: false,
    MENU_CONF: {
      uploadImage: {
        customUpload(file, insertFn) {
          // 通过 ref 调用，永远是最新版本，不受闭包旧值影响
          if (onPasteImageRef.current) {
            onPasteImageRef.current(file, insertFn)
          }
        }
      }
    }
  }

  return (
    <div className="w-full flex-1 wangeditor-no-border">
      <style>{`
        .wangeditor-no-border .w-e-text-container {
          background-color: transparent !important;
          color: inherit;
        }
        .wangeditor-no-border .w-e-text-container [data-slate-editor] {
          padding: 0 !important;
          font-size: 1.125rem;
          line-height: 1.8;
          min-height: 50vh;
        }
        /* remove inner borders */
        .wangeditor-no-border .w-e-text-container { border: none !important; outline: none !important; }
        /* Style typography nicely to match Stitch prose */
        .w-e-text-container [data-slate-editor] h1 { font-size: 2.5rem; font-weight: 800; margin-bottom: 1.5rem; }
        .w-e-text-container [data-slate-editor] h2 { font-size: 2rem; font-weight: 700; margin-bottom: 1.25rem; }
        .w-e-text-container [data-slate-editor] p { margin-bottom: 1rem; }
      `}</style>
      <Editor
        defaultConfig={editorConfig}
        value={value}
        onCreated={setEditor}
        onChange={ed => onChange(ed.getHtml())}
        mode="default"
        style={{ height: '100%', overflowY: 'hidden' }}
      />
    </div>
  )
})

export default WangEditorArea
