// Apply before the stylesheet loads, including on the unlock screen.
;(() => {
  const root = document.documentElement
  const key = 'brote:theme'
  let saved
  try { saved = localStorage.getItem(key) } catch {}
  root.dataset.theme = saved === 'dark' || saved === 'light'
    ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('theme')
    function render() {
      const dark = root.dataset.theme === 'dark'
      button.title = dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'
      button.setAttribute('aria-label', button.title)
      button.querySelector('path').setAttribute('d', dark
        ? 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5'
        : 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z')
    }
    render()
    button.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
      render()
      try { localStorage.setItem(key, root.dataset.theme) } catch {}
    })
  })
})()
