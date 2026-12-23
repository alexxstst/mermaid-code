# Mermaid Code

Настольный редактор Mermaid на Rust, Tauri 2 и React с TypeScript. [Скачать для Windows или Linux](https://github.com/alexxstst/mermaid-code/releases/latest).

Включите **MCP** в верхней панели и укажите клиенту Streamable HTTP адрес `http://127.0.0.1:37079/mcp`. Сервер запускается внутри приложения. Включайте его только для доверенных локальных клиентов. Им доступны имена и пути схем открытой папки.

Для совместного просмотра вызовите `preview_diagram` с полем `code`. Сохраните полученный `preview_id` и передайте его в `wait_for_feedback`. В открывшейся вкладке выберите блок и нажмите **Задать вопрос**. При отсутствии вопроса за время ожидания вернётся `feedback: null`. Клиент может повторить запрос. Вопросы хранятся до получения, закрытия вкладки или выключения сервера. Ответ остаётся в исходном диалоге.

Для разработки нужны Rust stable, системные зависимости Tauri 2, Node из `.node-version` и pnpm из `package.json`. Выполните `pnpm install --frozen-lockfile`, затем `pnpm tauri:dev` или `pnpm storybook`. Для Linux список системных пакетов есть в [workflow сборки](.github/workflows/build-test.yml). Теги `v*` запускают подготовку черновика релиза. Ключ подписи хранится в секрете Actions `TAURI_SIGNING_PRIVATE_KEY`.

[План оптимизации](RUST-PLAN.md) · [MIT](LICENSE) · [Исходный проект](https://github.com/m8524769/mermaid-code)
