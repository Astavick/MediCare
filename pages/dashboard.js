import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { collection, query, where, getDocs, updateDoc, doc, increment } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import Link from 'next/link'

export default function Dashboard() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      if (!u) {
        router.push('/')
      } else {
        setUser(u)
        fetchAppointments(u.uid)
      }
    })
    return () => unsubscribe()
  }, [])

  async function fetchAppointments(uid) {
    const q = query(collection(db, 'appointments'), where('userId', '==', uid))
    const snapshot = await getDocs(q)
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    setAppointments(list)
    setLoading(false)
  }

  async function handleCancel(appointmentId, slotId) {
    if (!confirm('Are you sure you want to cancel this appointment?')) return
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), { status: 'Cancelled' })
      await updateDoc(doc(db, 'slots', slotId), { currentBookings: increment(-1) })
      fetchAppointments(user.uid)
    } catch (err) {
      alert('Failed to cancel. Please try again.')
    }
  }

  function handleLogout() {
    auth.signOut()
    router.push('/')
  }

  return (
    <div className="min-h-screen bg-blue-50">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-900">MediCare</h1>
        <button onClick={handleLogout} className="text-sm text-red-500 hover:underline">
          Logout
        </button>
      </nav>

      <div className="max-w-4xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-6">Guardian Dashboard</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <Link href="/book">
            <div className="bg-blue-700 rounded-2xl shadow p-6 hover:bg-blue-800 transition cursor-pointer">
              <h3 className="text-lg font-bold text-white mb-1">Book Appointment</h3>
              <p className="text-blue-200 text-sm">Schedule a new clinic visit</p>
            </div>
          </Link>

          <Link href="/children">
            <div className="bg-white rounded-2xl shadow p-6 hover:shadow-md transition cursor-pointer border-l-4 border-blue-600">
              <h3 className="text-lg font-bold text-blue-900 mb-1">My Children</h3>
              <p className="text-gray-500 text-sm">Manage child profiles and immunizations</p>
            </div>
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <h3 className="text-lg font-bold text-blue-900 mb-4">My Appointments</h3>
          {loading ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : appointments.length === 0 ? (
            <p className="text-gray-500 text-sm">No appointments yet. Book one above!</p>
          ) : (
            <div className="space-y-3">
              {appointments.map((apt) => (
                <div key={apt.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <div>
                      <p className="font-semibold text-blue-900">{apt.doctorName}</p>
                      <p className="text-sm text-gray-500">{apt.appointmentDate} at {apt.timeSlot}</p>
                    </div>
                    <span className={`text-xs font-medium px-3 py-1 rounded-full ${
                      apt.status === 'Confirmed' ? 'bg-green-100 text-green-700' :
                      apt.status === 'Cancelled' ? 'bg-red-100 text-red-700' :
                      apt.status === 'Completed' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {apt.status}
                    </span>
                  </div>
                  {apt.status === 'Confirmed' && (
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={() => handleCancel(apt.id, apt.slotId)}
                        className="text-xs text-red-500 border border-red-300 rounded-lg px-3 py-1 hover:bg-red-50 transition"
                      >
                        Cancel
                      </button>
                      <Link href={`/reschedule/${apt.id}`} className="text-xs text-blue-600 border border-blue-300 rounded-lg px-3 py-1 hover:bg-blue-50 transition">
                        Reschedule
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}