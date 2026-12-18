import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('Unhandled UI error', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="state state-error" role="alert" style={{ marginTop: '4rem' }}>
        <h2>Something went wrong</h2>
        <p>Please reload the page. Your cart is saved.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Reload</button>
      </div>
    )
  }
}
