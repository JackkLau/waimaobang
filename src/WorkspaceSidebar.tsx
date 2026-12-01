import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronDown, X } from 'lucide-react'
import { groups, accessible, pathFor } from './workspaceNavigation'
import { roleNames, type Identity } from './teamApi'
import type { Navigate, Page } from './types'

export function WorkspaceSidebar({
  page,
  navigate,
  identity,
  onClose,
  compact = false,
  mobile = false,
}: {
  page: Page | 'missing'
  navigate: Navigate
  identity: Identity | null
  onClose: () => void
  compact?: boolean
  mobile?: boolean
}) {
  const [folded, setFolded] = useState<string[]>([])
  useEffect(() => {
    const group = groups.find((g) => g.items.some(([key]) => key === page))
    if (group) setFolded((prev) => prev.filter((v) => v !== group.name))
  }, [page])
  return (
    <aside
      className={'desk-side' + (mobile ? ' ws-mobile-side' : '')}
      aria-label="工作空间"
    >
      <div className="desk-brand">
        <img src="/brand.svg" width={38} height={38} alt="" />
        <div>
          <strong>外贸帮</strong>
          <small>TRADE DESK</small>
        </div>
        {mobile && (
          <button type="button" onClick={onClose} aria-label="关闭导航">
            <X size={20} />
          </button>
        )}
      </div>
      <nav aria-label="工作台导航">
        {groups.map((g, i) => {
          const items = g.items.filter(([key]) =>
            identity
              ? accessible(key, identity.actor.role)
              : key === 'dashboard' || key === 'catalog',
          )
          if (!items.length) return null
          const collapsed = !compact && folded.includes(g.name),
            listId = 'nav-section-' + (mobile ? 'm' : 'd') + i
          return (
            <div className="nav-section" key={g.name}>
              <button
                className="nav-label"
                aria-expanded={!collapsed}
                aria-controls={listId}
                onClick={() =>
                  setFolded((s) =>
                    s.includes(g.name)
                      ? s.filter((v) => v !== g.name)
                      : [...s, g.name],
                  )
                }
              >
                {g.name}
                <ChevronDown className={collapsed ? 'folded' : ''} size={13} />
              </button>
              <div id={listId} hidden={collapsed}>
                {items.map(([key, name, Icon]) => (
                  <a
                    key={key}
                    href={pathFor(key)}
                    aria-current={page === key ? 'page' : undefined}
                    aria-label={name}
                    title={name}
                    className={'nav-item' + (page === key ? ' selected' : '')}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                        return
                      e.preventDefault()
                      navigate(key)
                      onClose()
                    }}
                  >
                    <Icon size={17} />
                    <span>{name}</span>
                    {key === 'catalog' && (
                      <ArrowUpRight className="nav-tail" size={13} />
                    )}
                  </a>
                ))}
              </div>
            </div>
          )
        })}
      </nav>
      <div className="team-id">
        <span className="team-avatar">
          {(identity?.organization || '外贸').slice(0, 1)}
        </span>
        <div>
          <strong>{identity?.organization || '外贸业务团队'}</strong>
          <small>
            <i />
            {identity ? roleNames[identity.actor.role] : '团队工作区'}
          </small>
        </div>
      </div>
    </aside>
  )
}
