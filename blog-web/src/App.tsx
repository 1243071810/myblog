const swatches = [
  '--bg',
  '--card',
  '--card2',
  '--text',
  '--muted',
  '--line',
  '--green',
  '--blue',
  '--purple',
  '--orange',
  '--pink',
  '--yellow',
]

export default function App() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 bg-background px-6 text-foreground">
      <div className="text-center">
        <p className="font-mono text-sm text-muted-foreground">$ ./blog-web --theme</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight">
          myBlog 主题已接通
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          阶段①-2 · tokens.css → Tailwind 主题 · 暗色默认，点下方按钮切换
        </p>
      </div>

      <div className="flex max-w-3xl flex-wrap justify-center gap-4">
        {swatches.map((name) => (
          <div key={name} className="w-24">
            <div
              className="h-12 rounded-md border border-line"
              style={{ background: `var(${name})` }}
            />
            <p className="mt-1.5 text-center font-mono text-xs text-muted-foreground">
              {name}
            </p>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => document.documentElement.classList.toggle('dark')}
        className="cursor-pointer rounded-md border border-line bg-card2 px-5 py-2.5 font-mono text-sm text-foreground transition-colors hover:border-blue hover:text-blue"
      >
        $ toggle-theme
      </button>
    </main>
  )
}
