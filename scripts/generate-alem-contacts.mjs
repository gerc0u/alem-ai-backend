#!/usr/bin/env node
/**
 * Собирает `src/shared/directory/alem-contacts.json` из RTF-выгрузки с JSON внутри.
 * На macOS использует `textutil` для конвертации RTF → текст; на других ОС положите уже распарсенный JSON рядом или используйте онлайн-конвертер.
 *
 * Использование:
 *   node scripts/generate-alem-contacts.mjs [путь/к/mt.json.rtf]
 */

import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const rtfPath = path.resolve(process.argv[2] ?? path.join(root, 'mt.json.rtf'))
const outPath = path.join(root, 'src/shared/directory/alem-contacts.json')

function rtfToPlainText(rtfFile) {
  try {
    return execSync(`textutil -convert txt -stdout "${rtfFile}"`, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
  } catch {
    console.error(
      'Не удалось вызвать textutil. На macOS установите Xcode CLI или скопируйте JSON из RTF вручную и сохраните как UTF-8.',
    )
    process.exit(1)
  }
}

function buildDirectory(itemsPayload) {
  const j = itemsPayload
  const slimmed = {
    meta: {
      source: path.basename(rtfPath),
      generated_at: new Date().toISOString(),
      count: j.count,
    },
    contacts: j.items.map((item) => {
      const u = item.user
      const h = item.hr_profile
      return {
        id: u.id,
        keycloak_id: u.keycloak_id,
        iin: u.iin ?? h?.iin ?? null,
        email: u.email,
        username: u.username,
        full_name:
          u.full_name ?? [h?.last_name, h?.first_name, h?.middle_name].filter(Boolean).join(' ').trim(),
        first_name: u.first_name ?? h?.first_name ?? null,
        last_name: u.last_name ?? h?.last_name ?? null,
        middle_name: h?.middle_name ?? null,
        position: u.position ?? h?.job_name ?? null,
        avatar_url: u.avatar_url ?? null,
        is_active: u.is_active,
        role: u.role,
        ministry_id: u.ministry_id ?? null,
        state_body_id: u.state_body_id ?? null,
        department_id: u.department_id ?? null,
        division_id: u.division_id ?? null,
        organization: h?.name_go ?? null,
        department_unit: h?.sub_name ?? null,
        job_uid: h?.job_uid ?? null,
        sub_uid: h?.sub_uid ?? null,
        job_name: h?.job_name ?? null,
        person_code: h?.person_code ?? null,
        person_status: h?.person_status ?? null,
        absence_status: h?.absence_status || null,
        card_type: h?.card_type ?? null,
        bin: h?.bin ?? null,
        badge_code: h?.badge_code || null,
        last_order_number: h?.last_order_number || null,
        last_order_date: h?.last_order_date ?? null,
        last_begin_date: h?.last_begin_date ?? null,
        first_begin_date: h?.first_begin_date ?? null,
        doc_type: h?.doc_type || null,
        hr_profile_id: h?.id ?? null,
        user_created_at: u.created_at,
        hr_updated_at: h?.updated_at ?? null,
      }
    }),
  }
  return slimmed
}

function main() {
  if (!fs.existsSync(rtfPath)) {
    console.error('Файл не найден:', rtfPath)
    process.exit(1)
  }

  const plain = rtfToPlainText(rtfPath)
  const j = JSON.parse(plain)
  if (!j.items || !Array.isArray(j.items)) {
    console.error('Ожидался JSON с полем items[]')
    process.exit(1)
  }

  const dir = buildDirectory(j)
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, JSON.stringify(dir, null, 2), 'utf8')
  console.log('Записано', outPath, 'контактов:', dir.contacts.length)
}

main()
