'use client'

import * as XLSX from 'xlsx'

export function exportarAExcel(
  filas: Record<string, string | number | boolean | null | undefined>[],
  nombreHoja: string,
  nombreArchivo: string
): boolean {
  if (!filas || filas.length === 0) return false

  const hoja = XLSX.utils.json_to_sheet(filas)
  const libro = XLSX.utils.book_new()
  const sheetNameSafe = nombreHoja.replace(/[\\/?*[\]]/g, '').slice(0, 31) || 'Datos'
  XLSX.utils.book_append_sheet(libro, hoja, sheetNameSafe)

  const fecha = new Date().toISOString().slice(0, 10)
  const filename = `${nombreArchivo}_${fecha}.xlsx`
  XLSX.writeFile(libro, filename)
  return true
}
