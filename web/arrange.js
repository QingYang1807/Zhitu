const Arrange = (() => {
  function bounds(nodes) {
    const x = Math.min(...nodes.map((n) => n.x)),
      y = Math.min(...nodes.map((n) => n.y))
    return { x, y, w: Math.max(...nodes.map((n) => n.x + n.w)) - x, h: Math.max(...nodes.map((n) => n.y + n.h)) - y }
  }
  function groups(items) {
    const units = new Map()
    for (const item of items) {
      const key = item.group || item
      if (!units.has(key)) units.set(key, [])
      units.get(key).push(item)
    }
    return Array.from(units.values()).flatMap((members) => {
      const nodes = members.filter((n) => n.type)
      return nodes.length ? [{ ...bounds(nodes), members }] : []
    })
  }
  function apply(units, i) {
    const axis = i < 3 || i === 6 ? "x" : "y"
    const dim = axis === "x" ? "w" : "h"
    const region = bounds(units)
    const ratio = (i % 3) / 2
    const gap = (region[dim] - units.reduce((v, n) => v + n[dim], 0)) / (units.length - 1)
    let next = region[axis]
    units
      .sort((a, b) => a[axis] - b[axis])
      .forEach((unit) => {
        const pos = i < 6 ? region[axis] + (region[dim] - unit[dim]) * ratio : next
        const offset = pos - unit[axis]
        next += unit[dim] + gap
        for (const item of unit.members) {
          if (item.type) item[axis] += offset
          else for (const point of [item.from, item.to]) if (Array.isArray(point)) point[axis === "x" ? 0 : 1] += offset
        }
      })
  }
  function snap(drag, selection, delta, threshold) {
    drag.guides = []
    if (!threshold) return delta
    const selected = drag.before.nodes.filter((n) => selection.has(n.id))
    if (!selected.length) return delta
    const box = bounds(selected)
    const others = drag.before.nodes.filter((n) => !selection.has(n.id))
    return ["x", "y"].map((axis, i) => {
      const dim = i ? "h" : "w",
        cross = i ? "x" : "y",
        span = i ? "w" : "h"
      let best
      for (const node of others)
        for (const a of [0, 0.5, 1])
          for (const b of [0, 0.5, 1]) {
            const target = node[axis] + node[dim] * a
            const offset = target - (box[axis] + delta[i] + box[dim] * b)
            if (Math.abs(offset) <= threshold && (!best || Math.abs(offset) < Math.abs(best.offset)))
              best = { target, offset, node }
          }
      if (!best) return delta[i]
      const start = box[cross] + delta[1 - i]
      const low = Math.min(start, best.node[cross]) - 12
      const high = Math.max(start + box[span], best.node[cross] + best.node[span]) + 12
      drag.guides.push(i ? [low, best.target, high, best.target] : [best.target, low, best.target, high])
      return delta[i] + best.offset
    })
  }
  return { groups, apply, snap }
})()
