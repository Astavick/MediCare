import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { collection, addDoc, getDocs, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import Link from 'next/link'

const ADMIN_EMAIL = 'admin@medicare.co.ke'

export default function Slots() {
  const router = useRouter()
  const [doctors, setDoctors] = useState([])
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState('')
  const [timeLabel, setTimeLabel] = useState('')
  const [maxCapacity, setMaxCapacity] = useState(1)
  const [slots, setSlots] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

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
    setSlots(list)
  }

  async function handleAddSlot(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      await addDoc(collection(db, 'slots'), {
        doctorId,
        date,
        timeLabel,
        maxCapacity: parseInt(maxCapacity),
        currentBookings: 0,
        createdAt: serverTimestamp()
      })
      setSuccess('Slot added successfully!')
      setDoctorId('')
      setDate('')
      setTimeLabel('')
      setMaxCapacity(1)
      fetchSlots()
    } catch (err) {
      setError('Failed to add slot. Please try again.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-900">MediCare — Admin</h1>
        <Link href="/admin" className="text-sm text-blue-600 hover:underline">
          Back to Dashboard
        </Link>
      </nav>

      <div className="max-w-4xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-6">Configure Slots</h2>

        <div className="bg-white rounded-2xl shadow p-6 mb-8">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Add New Slot</h3>
          <form onSubmit={handleAddSlot} className="space-y-4">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Doctor</label>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">-- Select a doctor --</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.fullName} — {doctor.specialization}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Time Slot</label>
              <input
                type="text"
                value={timeLabel}
                onChange={(e) => setTimeLabel(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 09:00 AM"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Max Patients</label>
              <input
                type="number"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="1"
                required
              />
            </div>

            {error && <p className="text-red-500 text-sm">{error}</p>}
            {success && <p className="text-green-500 text-sm">{success}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-700 text-white py-2 rounded-lg font-semibold hover:bg-blue-800 transition disabled:opacity-50"
            >
              {loading ? 'Adding...' : 'Add Slot'}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Existing Slots</h3>
          {slots.length === 0 ? (
            <p className="text-gray-500 text-sm">No slots configured yet.</p>
          ) : (
            <div className="space-y-3">
              {slots.map((slot) => (
                <div key={slot.id} className="border border-gray-200 rounded-lg p-4">
                  <p className="font-semibold text-blue-900">{slot.timeLabel} — {slot.date}</p>
                  <p className="text-sm text-gray-500">Capacity: {slot.currentBookings}/{slot.maxCapacity}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}