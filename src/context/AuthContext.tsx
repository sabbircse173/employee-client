import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import axios from 'axios'

const BASE_URL = 'http://localhost:8080'

interface AuthContextType {
  isAuthenticated: boolean
  getAccessToken: () => string | null
  setAccessToken: (token: string | null) => void
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  // accessToken lives in a ref — survives re-renders, cleared on tab close, never in localStorage
  const tokenRef = useRef<string | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const getAccessToken = useCallback(() => tokenRef.current, [])

  const setAccessToken = useCallback((token: string | null) => {
    tokenRef.current = token
    setIsAuthenticated(token !== null)
  }, [])

  const login = useCallback(
    async (username: string, password: string) => {
      const response = await axios.post(
        `${BASE_URL}/api/auth/login`,
        { username, password },
        { withCredentials: true } // allows Set-Cookie to be stored
      )
      // refreshToken arrives as HttpOnly cookie — browser stores it automatically
      // accessToken is in the response body
      setAccessToken(response.data.accessToken)
    },
    [setAccessToken]
  )

  const logout = useCallback(async () => {
    try {
      // Cookie is sent automatically; server deletes it from DB and clears it
      await axios.post(`${BASE_URL}/api/auth/logout`, {}, { withCredentials: true })
    } finally {
      setAccessToken(null)
    }
  }, [setAccessToken])

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, getAccessToken, setAccessToken, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}