import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { collection, getDocs, deleteDoc, doc } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import Link from 'next/link'

const ADMIN_EMAIL = 'admin@medicare.co.ke'

export default function Slots() {
  const router = useRouter()
  const [doctors, setDoctors] = useState([])
  const [slots, setSlots] = useState([])
  const [filterDoctor, setFilterDoctor] = useState('')
  const [filterDate, setFilterDate] = useState('')

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        router.push('/')
      } else if (user.email !== ADMIN_EMAIL) {
        router.push('/dashboard')
      } else {
        fetchDoctors()
        fetchSlots()
      }
    })
    return () => unsubscribe()
  }, [])

  async function fetchDoctors() {
    const snapshot = await getDocs(collection(db, 'doctors'))
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    setDoctors(list)
  }

  async function fetchSlots() {
    const snapshot = await getDocs(collection(db, 'slots'))
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    list.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date)
      const timeA = new Date(`2000-01-01 ${a.timeLabel}`)
      const timeB = new Date(`2000-01-01 ${b.timeLabel}`)
      return timeA - timeB
    })
    setSlots(list)
  }

  async function handleDeleteSlot(slotId) {
    if (!confirm('Are you sure you want to delete this slot?')) return
    try {
      await deleteDoc(doc(db, 'slots', slotId))
      fetchSlots()
    } catch (err) {
      alert('Failed to delete slot.')
    }
  }

  function getDoctorName(id) {
    const doctor = doctors.find(d => d.id === id)
    return doctor ? doctor.fullName : 'Unknown'
  }

  const filteredSlots = slots.filter(slot => {
    const matchDoctor = filterDoctor ? slot.doctorId === filterDoctor : true
    const matchDate = filterDate ? slot.date === filterDate : true
    return matchDoctor && matchDate
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-900">MediCare — Admin</h1>
        <Link href="/admin" className="text-sm text-blue-600 hover:underline">
          Back to Dashboard
        </Link>
      </nav>

      <div className="max-w-4xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-6">View Slots</h2>

        <div className="bg-white rounded-2xl shadow p-6">
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Doctor</label>
              <select
                value={filterDoctor}
                onChange={(e) => setFilterDoctor(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Doctors</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Date</label>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {filterDate || filterDoctor ? (
            <button
              onClick={() => { setFilterDoctor(''); setFilterDate('') }}
              className="text-sm text-red-500 hover:underline mb-4 block"
            >
              Clear filters
            </button>
          ) : null}

          <p className="text-sm text-gray-500 mb-4">{filteredSlots.length} slots found</p>

          {filteredSlots.length === 0 ? (
            <p className="text-gray-500 text-sm">No slots found.</p>
          ) : (
            <div className="space-y-3">
              {filteredSlots.map((slot) => (
                <div key={slot.id} className="border border-gray-200 rounded-lg p-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-blue-900">{slot.timeLabel} — {slot.date}</p>
                    <p className="text-sm text-gray-500">{getDoctorName(slot.doctorId)}</p>
                    <p className="text-sm text-gray-400">
                      Capacity: {slot.currentBookings}/{slot.maxCapacity}
                      {slot.currentBookings >= slot.maxCapacity && (
                        <span className="ml-2 text-red-500 font-medium">Full</span>
                      )}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteSlot(slot.id)}
                    className="text-xs text-red-500 border border-red-300 rounded-lg px-3 py-1 hover:bg-red-50 transition"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}