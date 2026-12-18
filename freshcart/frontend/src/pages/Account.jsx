import { useState } from 'react'
import Field from '../components/Field'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { errorMessage, fieldErrors } from '../lib/errors'
import { useTitle } from '../lib/useTitle'

function ProfileForm() {
  const { user, updateProfile } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({
    name: user.name, phone: user.phone || '', address_line: user.address_line || '',
    city: user.city || '', state: user.state || '', pincode: user.pincode || '',
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      await updateProfile(form)
      toast.success('Profile saved.')
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} noValidate className="panel">
      <h2>Profile and default address</h2>
      <Field label="Email" value={user.email} disabled readOnly hint="Your email is your sign-in and can’t be changed here." />
      <div className="grid-2">
        <Field label="Full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <Field label="Mobile number" type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
      </div>
      <Field label="Address" value={form.address_line} onChange={set('address_line')} error={errors.address_line} autoComplete="street-address" />
      <div className="grid-3">
        <Field label="City" value={form.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" />
        <Field label="State" value={form.state} onChange={set('state')} error={errors.state} autoComplete="address-level1" />
        <Field label="PIN code" inputMode="numeric" maxLength={6} value={form.pincode} onChange={set('pincode')} error={errors.pincode} autoComplete="postal-code" />
      </div>
      <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </form>
  )
}

function PasswordForm() {
  const { changePassword } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ old_password: '', new_password: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      await changePassword(form)
      setForm({ old_password: '', new_password: '' })
      toast.success('Password changed.')
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} noValidate className="panel">
      <h2>Change password</h2>
      <Field label="Current password" type="password" value={form.old_password} onChange={set('old_password')} error={errors.old_password} autoComplete="current-password" />
      <Field label="New password" type="password" value={form.new_password} onChange={set('new_password')} error={errors.new_password} autoComplete="new-password" hint="At least 8 characters, not too common." />
      <button type="submit" className="btn" disabled={busy || !form.old_password || !form.new_password}>Update password</button>
    </form>
  )
}

export default function Account() {
  useTitle('Account')
  const { logout } = useAuth()
  return (
    <>
      <div className="order-head">
        <h1>Your account</h1>
        <button type="button" className="btn btn-ghost" onClick={logout}>Sign out</button>
      </div>
      <div className="stack narrow">
        <ProfileForm />
        <PasswordForm />
      </div>
    </>
  )
}
