import { Link, useNavigate } from 'react-router-dom'
import { LoginForm } from '@/features/auth/components/LoginForm'

export function LoginPage() {
  const navigate = useNavigate()

  return (
    <>
      <LoginForm onSuccess={() => navigate('/home', { replace: true })} />
      <p className="auth-switch">
        New to NOCTURNE? <Link to="/register">Create an account</Link>
      </p>
    </>
  )
}
