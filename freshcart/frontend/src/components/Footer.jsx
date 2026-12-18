import { useStore } from '../context/StoreContext'

export default function Footer() {
  const { config } = useStore()
  return (
    <footer className="site-footer">
      <div className="container foot">
        <div>
          <p className="foot-brand">{config.store_name}</p>
          <p>Fresh groceries, delivered.</p>
        </div>
        <p className="fine">© {new Date().getFullYear()} {config.store_name}</p>
      </div>
    </footer>
  )
}