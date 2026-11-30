# School Management System

A full-stack modern School Management platform built with Next.js 16, Tailwind CSS v4, shadcn/ui, Redux Toolkit, and Prisma ORM with PostgreSQL.

---

## 🚀 Tech Stack

- **Framework:** Next.js `16.4.6` (App Router + Turbopack)
- **UI Components:** [shadcn/ui](https://ui.shadcn.com) (`button`, `card`, `input`, `badge`, etc.)
- **Styling:** Tailwind CSS `v4.3.3`
- **State Management:** Redux Toolkit (`@reduxjs/toolkit` + `react-redux`)
- **Database ORM:** Prisma `7.10.1` with `@prisma/adapter-pg`
- **Database:** PostgreSQL
- **Language:** TypeScript 5+ & React 19

---

## 📁 Project Structure

```text
├── prisma/
│   ├── schema.prisma         # Prisma schema (User, Student, Teacher, Course)
│   └── prisma7.config.ts     # Prisma configuration
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── students/     # Next.js API route for Prisma CRUD
│   │   ├── globals.css       # Tailwind CSS v4 & theme variables
│   │   ├── layout.tsx        # Root layout with Redux Provider
│   │   └── page.tsx          # Interactive Dashboard demo
│   ├── components/
│   │   ├── dashboard/        # Dashboard demo with Redux & Shadcn
│   │   └── ui/               # shadcn UI components (button, card, input, badge)
│   ├── generated/
│   │   └── prisma/           # Generated Prisma Client
│   ├── lib/
│   │   ├── prisma.ts         # Prisma client singleton instance with PostgreSQL adapter
│   │   └── utils.ts          # Classnames & UI utility functions
│   └── redux/
│       ├── features/
│       │   └── schoolSlice.ts # Redux state slice for School/Student management
│       ├── hooks.ts          # Typed Redux hooks (useAppDispatch, useAppSelector)
│       ├── provider.tsx      # Client-side Redux Provider
│       └── store.ts          # Redux Store configuration
├── .env                      # Environment variables (DATABASE_URL)
├── .env.example              # Template environment variables
├── package.json
└── tsconfig.json
```

---

## 🛠️ Getting Started

### 1. Configure PostgreSQL Database

Update `.env` with your PostgreSQL connection URL:
```env
DATABASE_URL="postgresql://<USER>:<PASSWORD>@localhost:5432/<DB_NAME>?schema=public"
```

### 2. Push Database Schema or Run Migrations

```bash
# Push schema directly to your PostgreSQL database
npm run prisma:push

# Or run migrations:
npm run prisma:migrate
```

### 3. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🗄️ Database Management

- **Open Prisma Studio:**
  ```bash
  npm run prisma:studio
  ```
- **Re-generate Prisma Client:**
  ```bash
  npm run prisma:generate
  ```
