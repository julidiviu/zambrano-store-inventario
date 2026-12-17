'use client';

export function BotonTema({ mostrarTexto = false }: { mostrarTexto?: boolean }) {
  function alternarTema() {
    const raiz = document.documentElement;
    const oscuro = raiz.classList.toggle('dark');
    try {
      localStorage.setItem('tema', oscuro ? 'oscuro' : 'claro');
    } catch {
      // Si el navegador bloquea localStorage, el cambio aplica solo a esta sesión.
    }
    raiz.style.colorScheme = oscuro ? 'dark' : 'light';
  }

  return (
    <button
      type="button"
      onClick={alternarTema}
      aria-label="Cambiar entre modo claro y oscuro"
      title="Cambiar tema"
      className={
        mostrarTexto
          ? 'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-tinta-suave transition-colors hover:bg-fondo hover:text-tinta'
          : 'flex h-9 w-9 items-center justify-center rounded-xl border border-borde bg-superficie text-tinta-suave transition-colors hover:text-tinta'
      }
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-[18px] w-[18px] shrink-0 dark:hidden"
        aria-hidden="true"
      >
        <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="hidden h-[18px] w-[18px] shrink-0 dark:block"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      {mostrarTexto ? (
        <>
          <span className="dark:hidden">Modo oscuro</span>
          <span className="hidden dark:inline">Modo claro</span>
        </>
      ) : null}
    </button>
  );
}
