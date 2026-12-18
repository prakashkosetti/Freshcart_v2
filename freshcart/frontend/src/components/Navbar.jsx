import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import { CartIcon, HeartIcon, UserIcon } from './Icons'

export default function Navbar() {
  const { user } = useAuth()
  const { count } = useCart()
  const wishlist = useWishlist()

  return (
    <header className="site-header">
      <div className="container bar">
        <Link to="/" className="brand" aria-label="FreshCart home">
          <img src="/favicon.svg" alt="" width="30" height="30" />
          <span>FreshCart</span>
        </Link>

        <nav className="primary-nav" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/products">Shop</NavLink>
          <NavLink to="/categories">Categories</NavLink>
          {user && <NavLink to="/orders">My orders</NavLink>}
        </nav>

        <div className="actions">
          <Link to="/wishlist" className="icon-link" aria-label={`Wishlist, ${wishlist.ids.length} saved`}>
            <HeartIcon />
            {wishlist.ids.length > 0 && <span className="count">{wishlist.ids.length}</span>}
          </Link>
          <Link to="/cart" className="icon-link" aria-label={`Cart, ${count} items`}>
            <CartIcon />
            {count > 0 && <span className="count">{count}</span>}
          </Link>
          {user ? (
            <Link to="/account" className="icon-link account-link" aria-label="Your account">
              <UserIcon />
              <span className="account-name">{user.name.split(' ')[0]}</span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn-sm">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  )
}
