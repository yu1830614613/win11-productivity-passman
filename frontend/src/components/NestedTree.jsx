import React, { useState } from 'react'
import * as Lucide from 'lucide-react'

const TreeNode = ({ node, level = 0, onSelect, selectedId, onContextMenu, expandedNodes, toggleExpand, getChildren }) => {
  const children = getChildren(node.id)
  const isExpanded = expandedNodes.has(node.id)
  const isFolder = node.type === 'folder' || node.type === 'notebook'
  const Icon = isFolder ? (isExpanded ? Lucide.FolderOpen : Lucide.Folder) : Lucide.FileText

  return (
    <div className="tree-node-wrapper">
      <div 
        className={`tree-node-item ${selectedId === node.id ? 'selected' : ''}`}
        style={{ paddingLeft: level * 16 + 12 }}
        onClick={(e) => {
          e.stopPropagation()
          if (isFolder) toggleExpand(node.id)
          onSelect(node)
        }}
        onContextMenu={(e) => onContextMenu(e, node)}
      >
        <div className="tree-node-chevron" style={{ width: 16, display: 'flex', alignItems: 'center' }}>
          {isFolder && children.length > 0 && (
            <Lucide.ChevronRight 
              size={12} 
              style={{ 
                transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)', 
                transition: 'transform var(--transition-fast)',
                opacity: 0.5
              }} 
            />
          )}
        </div>
        <Icon size={16} className="tree-node-icon" style={{ color: isFolder ? 'var(--color-cta)' : 'var(--color-text-muted)' }} />
        <span className="truncate">{node.name || node.title || '无标题'}</span>
      </div>
      
      {isFolder && isExpanded && children.length > 0 && (
        <div className="tree-node-children">
          {children.map(child => (
            <TreeNode 
              key={child.id} 
              node={child} 
              level={level + 1} 
              onSelect={onSelect} 
              selectedId={selectedId} 
              onContextMenu={onContextMenu}
              expandedNodes={expandedNodes}
              toggleExpand={toggleExpand}
              getChildren={getChildren}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function NestedTree({ data, onSelect, selectedId, onContextMenu, rootId = null }) {
  const [expandedNodes, setExpandedNodes] = useState(new Set([rootId]))

  const toggleExpand = (id) => {
    const next = new Set(expandedNodes)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setExpandedNodes(next)
  }

  const getChildren = (parentId) => {
    return data.filter(item => item.parentId === parentId)
  }

  const rootItems = getChildren(rootId)

  return (
    <div className="nested-tree-container" style={{ userSelect: 'none' }}>
      {rootItems.length > 0 ? (
        rootItems.map(item => (
          <TreeNode 
            key={item.id} 
            node={item} 
            onSelect={onSelect} 
            selectedId={selectedId} 
            onContextMenu={onContextMenu}
            expandedNodes={expandedNodes}
            toggleExpand={toggleExpand}
            getChildren={getChildren}
          />
        ))
      ) : (
        <div style={{ padding: '20px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
          暂无内容，右键点击新建
        </div>
      )}
    </div>
  )
}
