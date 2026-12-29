export default function Brand({ newTab = false }: { newTab?: boolean }) {
  return (
    <a
      className="brand"
      href="/"
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener' : undefined}
    >
      <img src="/metagrid.svg" width="38" height="38" alt="" />
      metagrid
    </a>
  )
}
