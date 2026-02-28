import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { configureInterceptors } from '../api/axiosInstance'
import api from '../api/axiosInstance'
import styles from './EmployeesPage.module.css'

interface Employee {
  empName: string
  empSalary: number
  department?: { deptName: string }
}

export default function EmployeesPage() {
  const { getAccessToken, setAccessToken, logout } = useAuth()
  const navigate = useNavigate()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  configureInterceptors(getAccessToken, setAccessToken, () => navigate('/login'))

  useEffect(() => {
    api
      .get<Employee[]>('/restApi/employees')
      .then((res) => setEmployees(res.data))
      .catch(() => setError('Failed to load employees.'))
      .finally(() => setLoading(false))
  }, [])

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Employees</h2>
        <button className={styles.logoutBtn} onClick={handleLogout}>
          Logout
        </button>
      </div>

      {loading && <p className={styles.loading}>Loading…</p>}
      {error && <p className={styles.error}>{error}</p>}

      {!loading && !error && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Department</th>
              <th>Salary</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp, i) => (
              <tr key={i}>
                <td>{emp.empName}</td>
                <td>{emp.department?.deptName ?? '—'}</td>
                <td>{emp.empSalary.toLocaleString()}</td>
              </tr>
            ))}
            {employees.length === 0 && (
              <tr>
                <td colSpan={3} className={styles.empty}>
                  No employees found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  )
}