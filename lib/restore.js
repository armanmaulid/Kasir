// Potongan SQL: kembalikan stok dari kolom need ([{id, qty}]) milik baris pada CTE "x"
export const RESTORE = `
  UPDATE products p SET stock = p.stock + n.qty
  FROM (SELECT (e->>'id')::bigint AS id, sum((e->>'qty')::numeric) AS qty
        FROM x, jsonb_array_elements(x.need) e GROUP BY 1) n
  WHERE p.id = n.id`;
