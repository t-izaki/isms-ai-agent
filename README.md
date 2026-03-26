This is a [Next.js](https://nextjs.org) project for trying the **Vercel AI SDK** (useChat + agent-style tools) locally.

## セットアップ

1. **環境変数**  
   `.env.local.example` をコピーして `.env.local` を作成し、`OPENAI_API_KEY` または `AI_GATEWAY_API_KEY` を設定する。

   ```bash
   cp .env.local.example .env.local
   ```

2. **AI SDK を実装する場所**
   - **API**: `app/api/chat/route.ts` — `streamText` と model / messages（と必要なら tools）を実装する。
   - **フロント**: `app/page.tsx` — `useChat()` の利用と、`messages` の表示・送信フォームを実装する。

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## GitHub に push する

自分の Mac のターミナルで（Cursor の統合ターミナルで可）、プロジェクト直下から:

```bash
gh auth login   # 初回のみ（ブラウザで GitHub にログイン）
gh repo create isms-ai-agent --public --source=. --remote=origin --push
```

- リポジトリ名を変える場合は `isms-ai-agent` を置き換える。非公開にするなら `--private`。
- `gh` を使わない場合: GitHub 上で空の `isms-ai-agent` リポジトリを作成し、`git remote add origin git@github.com:<あなたのユーザー名>/isms-ai-agent.git` のあと `git push -u origin main`。

**注意:** このリポジトリではグローバルの `commit.template` と古い Git の組み合わせで `git commit` が失敗することがある。そのときは `git -c commit.template= commit ...` を使うか、ルートで `git config commit.template ""` が既に入っているか確認する。

## Deploy on Vercel

1. [Vercel](https://vercel.com/new) で GitHub リポジトリを Import する。
2. **Environment Variables** に `OPENAI_API_KEY` を設定する（ローカルと同様）。

詳細は [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) を参照。
