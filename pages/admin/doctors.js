import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { collection, addDoc, getDocs, deleteDoc, doc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import Link from 'next/link'

const ADMIN_EMAIL = 'admin@medicare.co.ke'
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const DURATIONS = [15, 20, 30, 45, 60]

export default function Doctors() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [specialization, setSpecialization] = useState('')
  const [availableDays, setAvailableDays] = useState([])
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('16:00')
  const [slotDuration, setSlotDuration] = useState(30)
  const [maxCapacity, setMaxCapacity] = useState(3)
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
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
      }
    })
    return () => unsubscribe()
  }, [])

  async function fetchDoctors() {
    const snapshot = await getDocs(collection(db, 'doctors'))
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    setDoctors(list)
  }

  function toggleDay(day) {
    setAvailableDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    )
  }

  function generateSlotsForDoctor(doctor) {
    const slots = []
    const today = new Date()
    const dayMap = {
      'Sunday': 0, 'Monday': 1, 'Tuesday': 2, 'Wednesday': 3,
      'Thursday': 4, 'Friday': 5, 'Saturday': 6
    }

    for (let i = 0; i <= 30; i++) {
      const date = new Date(today)
      date.setDate(today.getDate() + i)
      const dayName = Object.keys(dayMap).find(k => dayMap[k] === date.getDay())

      if (doctor.availableDays.includes(dayName)) {
        const dateStr = date.toISOString().split('T')[0]
        const [startH, startM] = doctor.startTime.split(':').map(Number)
        const [endH, endM] = doctor.endTime.split(':').map(Number)
        const startMinutes = startH * 60 + startM
        const endMinutes = endH * 60 + endM

        for (let min = startMinutes; min < endMinutes; min += doctor.slotDuration) {
          const hours = Math.floor(min / 60)
          const minutes = min % 60
          const timeLabel = new Date(2000, 0, 1, hours, minutes)
            .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
          slots.push({
            doctorId: doctor.id,
            doctorName: doctor.fullName,
            date: dateStr,
            timeLabel,
            maxCapacity: doctor.maxCapacity,
            currentBookings: 0,
          })
        }
      }
    }
    return slots
  }

  async function handleAddDoctor(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (availableDays.length === 0) {
      setError('Please select at least one available day.')
      return
    }
    if (startTime >= endTime) {
      setError('End time must be after start time.')
      return
    }

    setLoading(true)
    try {
      const docRef = await addDoc(collection(db, 'doctors'), {
        fullName,
        specialization,
        availableDays,
        startTime,
        endTime,
        slotDuration: parseInt(slotDuration),
        maxCapacity: parseInt(maxCapacity),
        createdAt: serverTimestamp()
      })

      setSuccess('Doctor added! Generating slots for the next 30 days...')
      setGenerating(true)

      const newDoctor = {
        id: docRef.id,
        fullName,
        availableDays,
        startTime,
        endTime,
        slotDuration: parseInt(slotDuration),
        maxCapacity: parseInt(maxCapacity),
      }

      const slots = generateSlotsForDoctor(newDoctor)

      for (const slot of slots) {
        await addDoc(collection(db, 'slots'), {
          ...slot,
          createdAt: serverTimestamp()
        })
      }

      setSuccess(`Doctor added and ${slots.length} slots generated for the next 30 days!`)
      setFullName('')
      setSpecialization('')
      setAvailableDays([])
      setStartTime('08:00')
      setEndTime('16:00')
      setSlotDuration(30)
      setMaxCapacity(3)
      setGenerating(false)
      fetchDoctors()
    } catch (err) {
      setError('Failed to add doctor. Please try again.')
    }
    setLoading(false)
    setGenerating(false)
  }

  async function handleDelete(doctorId) {
    if (!confirm('Are you sure? This will delete the doctor but NOT their existing slots.')) return
    try {
      await deleteDoc(doc(db, 'doctors', doctorId))
      fetchDoctors()
    } catch (err) {
      alert('Failed to delete doctor.')
    }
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
        <h2 className="text-2xl font-bold text-blue-900 mb-6">Manage Doctors</h2>

        <div className="bg-white rounded-2xl shadow p-6 mb-8">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Add New Doctor</h3>
          <form onSubmit={handleAddDoctor} className="space-y-4">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Dr. John Kamau"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Specialization</label>
              <input
                type="text"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="General Practitioner"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Available Days</label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map(day => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`px-3 py-1 rounded-full text-sm font-medium border transition ${
                      availableDays.includes(day)
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Slot Duration</label>
                <select
                  value={slotDuration}
                  onChange={(e) => setSlotDuration(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DURATIONS.map(d => (
                    <option key={d} value={d}>{d} minutes</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Patients Per Slot</label>
                <input
                  type="number"
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  min="1"
                  max="20"
                  required
                />
              </div>
            </div>

            {error && <p className="text-red-500 text-sm">{error}</p>}
            {success && <p className="text-green-500 text-sm">{success}</p>}

            <button
              type="submit"
              disabled={loading || generating}
              className="w-full bg-blue-700 text-white py-2 rounded-lg font-semibold hover:bg-blue-800 transition disabled:opacity-50"
            >
              {generating ? 'Generating slots...' : loading ? 'Adding...' : 'Add Doctor & Generate Slots'}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Doctors List</h3>
          {doctors.length === 0 ? (
            <p className="text-gray-500 text-sm">No doctors added yet.</p>
          ) : (
            <div className="space-y-3">
              {doctors.map((doctor) => (
                <div key={doctor.id} className="border border-gray-200 rounded-lg p-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-blue-900">{doctor.fullName}</p>
                    <p className="text-sm text-gray-500">{doctor.specialization}</p>
                    <p className="text-xs text-gray-400">
                      {doctor.availableDays?.join(', ')} · {doctor.startTime} - {doctor.endTime} · {doctor.slotDuration}min slots · {doctor.maxCapacity} patients/slot
                    </p>
                  </div>
                  <button
                    onClick={() => handleDelete(doctor.id)}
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