import { useRouter } from 'next/router'
import { useEffect } from 'react'
import { auth } from '../lib/firebase'
import Link from 'next/link'

const ADMIN_EMAIL = 'admin@medicare.co.ke'

export default function Admin() {
  const router = useRouter()

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        router.push('/')
      } else if (user.email !== ADMIN_EMAIL) {
        router.push('/dashboard')
      }
    })
    return () => unsubscribe()
  }, [])

  function handleLogout() {
    auth.signOut()
    router.push('/')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-900">MediCare — Admin</h1>
        <button onClick={handleLogout} className="text-sm text-red-500 hover:underline">
          Logout
        </button>
      </nav>

      <div className="max-w-4xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-6">Admin Dashboard</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link href="/admin/doctors">
            <div className="bg-white rounded-2xl shadow p-6 hover:shadow-md transition cursor-pointer border-l-4 border-blue-600">
              <h3 className="text-lg font-bold text-blue-900 mb-1">Manage Doctors</h3>
              <p className="text-gray-500 text-sm">Add and view doctor profiles</p>
            </div>
          </Link>

          <Link href="/admin/slots">
            <div className="bg-white rounded-2xl shadow p-6 hover:shadow-md transition cursor-pointer border-l-4 border-green-600">
              <h3 className="text-lg font-bold text-blue-900 mb-1">Configure Slots</h3>
              <p className="text-gray-500 text-sm">Set available appointment time slots</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}