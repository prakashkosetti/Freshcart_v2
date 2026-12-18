import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Field from '../components/Field'
import { useAuth } from '../context/AuthContext'
import { errorMessage, fieldErrors } from '../lib/errors'
import { useTitle } from '../lib/useTitle'

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  useTitle(isRegister ? 'Create account' : 'Sign in')
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/'

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  if (user) return <Navigate to={from} replace />

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setFormError('')
    try {
      if (isRegister) await register(form)
      else await login(form.email, form.password)
      navigate(from, { replace: true })
    } catch (err) {
      setErrors(fieldErrors(err))
      setFormError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="auth-card">
      <h1>{isRegister ? 'Create your account' : 'Sign in'}</h1>
      <form onSubmit={submit} noValidate>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        {isRegister && <Field label="Full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" required />}
        <Field label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" required />
        {isRegister && <Field label="Mobile number (optional)" type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />}
        <Field label="Password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={set('password')} error={errors.password}
          autoComplete={isRegister ? 'new-password' : 'current-password'} hint={isRegister ? 'At least 8 characters, not too common.' : undefined} required />
        <label className="check">
          <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
          Show password
        </label>
        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <p className="switch">
        {isRegister ? 'Already have an account?' : 'New to FreshCart?'}{' '}
        <Link to={isRegister ? '/login' : '/register'} state={location.state}>
          {isRegister ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
  )
}
