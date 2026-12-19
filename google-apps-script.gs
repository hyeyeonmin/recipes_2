const SPREADSHEET_ID = '1zse1ViVtN3CIWY4EZLFsz4D9HBCfnJCBH6ovjAJQhao'

const SHEET_HEADERS = {
  fridge_items: ['timestamp', 'id', 'name', 'quantity', 'unit', 'expiryDate'],
  wishlist_recipes: ['timestamp', 'id', 'mode', 'title', 'ingredientsJson', 'stepsJson'],
  homemade_recipes: [
    'timestamp',
    'id',
    'order',
    'title',
    'cookingTime',
    'ingredientsJson',
    'stepsJson',
    'memo',
  ],
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  )
}

function getSheet_(sheetName) {
  const headers = SHEET_HEADERS[sheetName]
  if (!headers) {
    throw new Error('지원하지 않는 시트 이름입니다: ' + sheetName)
  }

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID)
  let sheet = ss.getSheetByName(sheetName)
  if (!sheet) {
    sheet = ss.insertSheet(sheetName)
    sheet.appendRow(headers)
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers)
  }

  return { sheet: sheet, headers: headers }
}

function rowsToObjects_(sheet, headers) {
  const lastRow = sheet.getLastRow()
  if (lastRow <= 1) return []

  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues()
  return values.map(function (row) {
    const obj = {}
    headers.forEach(function (key, idx) {
      obj[key] = row[idx]
    })
    return obj
  })
}

function findRowIndexById_(sheet, headers, id) {
  const idCol = headers.indexOf('id') + 1
  if (idCol <= 0) return -1

  const lastRow = sheet.getLastRow()
  if (lastRow <= 1) return -1

  const ids = sheet.getRange(2, idCol, lastRow - 1, 1).getValues()
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      return i + 2
    }
  }
  return -1
}

// READ: GET ?sheet=fridge_items | wishlist_recipes | homemade_recipes
function doGet(e) {
  try {
    const sheetName = (e && e.parameter && e.parameter.sheet) || ''
    const { sheet, headers } = getSheet_(sheetName)
    const items = rowsToObjects_(sheet, headers)
    return jsonResponse_({ ok: true, sheet: sheetName, items: items })
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message })
  }
}

// CREATE / UPDATE / DELETE: POST JSON { sheet, action, data, id }
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}')
    const sheetName = body.sheet
    const action = body.action
    const data = body.data || {}
    const { sheet, headers } = getSheet_(sheetName)

    if (action === 'create') {
      const now = new Date().toISOString()
      const row = headers.map(function (key) {
        if (key === 'timestamp') return data.timestamp || now
        if (key === 'id') return data.id || Utilities.getUuid()
        return data[key] !== undefined ? data[key] : ''
      })
      sheet.appendRow(row)
      return jsonResponse_({ ok: true, action: 'create', sheet: sheetName })
    }

    if (action === 'update') {
      const targetId = body.id || data.id
      if (!targetId) throw new Error('수정할 항목의 id가 필요합니다.')

      const rowIndex = findRowIndexById_(sheet, headers, targetId)
      if (rowIndex === -1) throw new Error('해당 id를 찾을 수 없습니다: ' + targetId)

      const existing = sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0]
      const updated = headers.map(function (key, idx) {
        if (key === 'timestamp') return new Date().toISOString()
        if (key === 'id') return existing[idx]
        return data[key] !== undefined ? data[key] : existing[idx]
      })
      sheet.getRange(rowIndex, 1, 1, headers.length).setValues([updated])
      return jsonResponse_({ ok: true, action: 'update', sheet: sheetName, id: targetId })
    }

    if (action === 'delete') {
      const targetId = body.id || data.id
      if (!targetId) throw new Error('삭제할 항목의 id가 필요합니다.')

      const rowIndex = findRowIndexById_(sheet, headers, targetId)
      if (rowIndex === -1) throw new Error('해당 id를 찾을 수 없습니다: ' + targetId)

      sheet.deleteRow(rowIndex)
      return jsonResponse_({ ok: true, action: 'delete', sheet: sheetName, id: targetId })
    }

    throw new Error('지원하지 않는 action입니다: ' + action)
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message })
  }
}
