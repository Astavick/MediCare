import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { collection, getDocs, updateDoc, doc } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import Link from 'next/link'

const ADMIN_EMAIL = 'admin@medicare.co.ke'

export default function Admin() {
  const router = useRouter()
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterDate, setFilterDate] = useState('')

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        router.push('/')
      } else if (user.email !== ADMIN_EMAIL) {
        router.push('/dashboard')
      } else {
        fetchAppointments()
      }
    })
    return () => unsubscribe()
  }, [])

  async function fetchAppointments() {
    const snapshot = await getDocs(collection(db, 'appointments'))
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    setAppointments(list)
    setLoading(false)
  }

  async function handleStatusUpdate(appointmentId, newStatus) {
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), { status: newStatus })
      fetchAppointments()
    } catch (err) {
      alert('Failed to update status.')
    }
  }

  function handleLogout() {
    auth.signOut()
    router.push('/')
  }

  function handlePrintReport() {
    window.print()
  }

  const filteredAppointments = filterDate
    ? appointments.filter(apt => apt.appointmentDate === filterDate)
    : appointments

  const confirmed = filteredAppointments.filter(a => a.status === 'Confirmed').length
  const completed = filteredAppointments.filter(a => a.status === 'Completed').length
  const cancelled = filteredAppointments.filter(a => a.status === 'Cancelled').length

  return (
    <div className="min-h-screen bg-gray-50">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; }
        }
      `}</style>

      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center no-print">
        <h1 className="text-xl font-bold text-blue-900">MediCare — Admin</h1>
        <button onClick={handleLogout} className="text-sm text-red-500 hover:underline">
          Logout
        </button>
      </nav>

      <div className="max-w-4xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-6">Admin Dashboard</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 no-print">
          <Link href="/admin/doctors">
            <div className="bg-white rounded-2xl shadow p-6 hover:shadow-md transition cursor-pointer border-l-4 border-blue-600">
              <h3 className="text-lg font-bold text-blue-900 mb-1">Manage Doctors</h3>
              <p className="text-gray-500 text-sm">Add and view doctor profiles</p>
            </div>
          </Link>
         <Link href="/admin/slots">
  <div className="bg-white rounded-2xl shadow p-6 hover:shadow-md transition cursor-pointer border-l-4 border-green-600">
    <h3 className="text-lg font-bold text-blue-900 mb-1">View Slots</h3>
    <p className="text-gray-500 text-sm">View and manage generated appointment slots</p>
  </div>
</Link>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <div className="flex justify-between items-center mb-4 no-print">
            <h3 className="text-lg font-bold text-blue-900">All Appointments</h3>
            <button
              onClick={handlePrintReport}
              className="bg-blue-700 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-800 transition"
            >
              Export Report (PDF)
            </button>
          </div>

          <div className="mb-4 no-print">
            <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Date</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {filterDate && (
              <button
                onClick={() => setFilterDate('')}
                className="ml-2 text-sm text-red-500 hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-green-700">{confirmed}</p>
              <p className="text-sm text-green-600">Confirmed</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-blue-700">{completed}</p>
              <p className="text-sm text-blue-600">Completed</p>
            </div>
            <div className="bg-red-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-red-700">{cancelled}</p>
              <p className="text-sm text-red-600">Cancelled</p>
            </div>
          </div>

          <div className="print-header mb-4" style={{display:'none'}}>
            <h2 className="text-xl font-bold">MediCare — Appointments Report</h2>
            <p className="text-sm text-gray-500">
              {filterDate ? `Date: ${filterDate}` : 'All Appointments'} | Generated: {new Date().toLocaleDateString()}
            </p>
          </div>

          {loading ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : filteredAppointments.length === 0 ? (
            <p className="text-gray-500 text-sm">No appointments found.</p>
          ) : (
            <div className="space-y-3">
              {filteredAppointments.map((apt) => (
                <div key={apt.id} className="border border-gray-200 rounded-lg p-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-blue-900">{apt.doctorName}</p>
                    <p className="text-sm text-gray-500">{apt.appointmentDate} at {apt.timeSlot}</p>
                    <p className="text-xs text-gray-400">User ID: {apt.userId}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium px-3 py-1 rounded-full ${
                      apt.status === 'Confirmed' ? 'bg-green-100 text-green-700' :
                      apt.status === 'Cancelled' ? 'bg-red-100 text-red-700' :
                      apt.status === 'Completed' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {apt.status}
                    </span>
                    {apt.status === 'Confirmed' && (
                      <button
                        onClick={() => handleStatusUpdate(apt.id, 'Completed')}
                        className="no-print text-xs text-blue-600 border border-blue-300 rounded-lg px-3 py-1 hover:bg-blue-50 transition"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}