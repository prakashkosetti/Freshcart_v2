import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Account from './pages/Account'
import AuthPage from './pages/AuthPage'
import Cart from './pages/Cart'
import Categories from './pages/Categories'
import Checkout from './pages/Checkout'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import OrderDetail from './pages/OrderDetail'
import Orders from './pages/Orders'
import ProductDetail from './pages/ProductDetail'
import Products from './pages/Products'
import Wishlist from './pages/Wishlist'

const secure = (element) => <ProtectedRoute>{element}</ProtectedRoute>

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="products" element={<Products />} />
        <Route path="products/:id" element={<ProductDetail />} />
        <Route path="categories" element={<Categories />} />
        <Route path="wishlist" element={<Wishlist />} />
        <Route path="cart" element={<Cart />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route path="checkout" element={secure(<Checkout />)} />
        <Route path="orders" element={secure(<Orders />)} />
        <Route path="orders/:id" element={secure(<OrderDetail />)} />
        <Route path="account" element={secure(<Account />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
