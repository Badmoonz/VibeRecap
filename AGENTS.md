# VibeRecap

## Сценарии и оформление

- **Рекап.** При сборке ролика, смене языка, обновлении статистики или правке сценария прочитай [общий скилл](.agents/skills/recap/SKILL.md) целиком и примени его к исходному запросу.

## Контракты и проверки

- **Статистика.** Контракт `StatsReport` и envelope задан в `src/shared/stats-schema.ts`. Для сценариев используй `output/stats.json`, для тестов — обезличенные примеры из `tests/fixtures/`.
- **Публикация.** Сканер возвращает один JSON через stdout. Файлы статистики пишет CLI. Сохраняй проверку общего `generationId` во всех командах чтения и авторский `recap.json` при повторном `parse`.
- **Приватность.** Храни локальные артефакты в игнорируемом `output/`. Проверяй сценарии через `validate` и `build` с Privacy Lint Guard.
- **Проверки TypeScript.** Перед сдачей выполни `npm run typecheck`, `npm run build:prebuilt`, `npm test` и `git diff --check`.
