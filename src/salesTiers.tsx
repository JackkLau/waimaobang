import { Button } from 'antd'
export type Tier = { quantity: number; price: string }
export function tiersFrom(raw: string): Tier[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    if (
      Array.isArray(v) &&
      v.every(
        (r) =>
          typeof r === 'object' &&
          r !== null &&
          typeof r.quantity === 'number' &&
          typeof r.price === 'string',
      )
    )
      return v
  } catch {}
  return raw
    .trim()
    .split('\n')
    .map((line) => {
      const [qty, p] = line.split(/\s+/)
      return { quantity: Number(qty.replace('+', '')) || 1, price: p || '' }
    })
}
export function TierEditor({
  value,
  change,
  disabled,
}: {
  value: string
  change: (v: string) => void
  disabled: boolean
}) {
  const rows = tiersFrom(value)
  const items = rows.length ? rows : [{ quantity: 1, price: '' }]
  const update = (i: number, v: Partial<Tier>) =>
    change(JSON.stringify(items.map((r, j) => (i === j ? { ...r, ...v } : r))))
  return (
    <div className="sales-tier">
      {items.map((r, i) => (
        <div key={i}>
          <input
            type="number"
            aria-label={'第' + (i + 1) + '档起订量'}
            min="1"
            required
            disabled={disabled}
            value={r.quantity || ''}
            onChange={(e) => update(i, { quantity: Number(e.target.value) })}
          />
          <input
            type="number"
            aria-label={'第' + (i + 1) + '档单价'}
            placeholder="单价"
            min=".01"
            step=".01"
            required
            disabled={disabled}
            value={r.price}
            onChange={(e) => update(i, { price: e.target.value })}
          />
          {items.length > 1 && !disabled && (
            <Button
              onClick={() =>
                change(JSON.stringify(items.filter((_, j) => i !== j)))
              }
            >
              移除
            </Button>
          )}
        </div>
      ))}
      {!disabled && (
        <Button
          size="small"
          disabled={items.length >= 20}
          onClick={() =>
            change(
              JSON.stringify([
                ...items,
                { quantity: items[items.length - 1].quantity + 1, price: '' },
              ]),
            )
          }
        >
          添加阶梯
        </Button>
      )}
    </div>
  )
}
