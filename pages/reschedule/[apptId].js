import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { doc, getDoc, getDocs, collection, query, where, updateDoc, addDoc, increment, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import Link from 'next/link'

export default function Reschedule() {
  const router = useRouter()
  const { apptId } = router.query
  const [user, setUser] = useState(null)
  const [appointment, setAppointment] = useState(null)
  const [doctors, setDoctors] = useState([])
  const [slots, setSlots] = useState([])
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      if (!u) {
        router.push('/')
      } else {
        setUser(u)
        fetchDoctors()
      }
    })
    return () => unsubscribe()
  }, [router])

  useEffect(() => {
    if (apptId) fetchAppointment()
  }, [apptId, fetchAppointment])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  async function fetchAppointment() {
    const docRef = doc(db, 'appointments', apptId)
    const docSnap = await getDoc(docRef)
    if (docSnap.exists()) {
      setAppointment({ id: docSnap.id, ...docSnap.data() })
    }
  }

  async function fetchDoctors() {
    const snapshot = await getDocs(collection(db, 'doctors'))
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    setDoctors(list)
  }

  async function fetchSlots(doctorId, date) {
    const q = query(
      collection(db, 'slots'),
      where('doctorId', '==', doctorId),
      where('date', '==', date)
    )
    const snapshot = await getDocs(q)
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    list.sort((a, b) => {
      const timeA = new Date(`2000-01-01 ${a.timeLabel}`)
      const timeB = new Date(`2000-01-01 ${b.timeLabel}`)
      return timeA - timeB
    })
    setSlots(list)
  }

  function handleDoctorSelect(doctor) {
    setSelectedDoctor(doctor)
    setSelectedSlot(null)
    setSlots([])
    setStep(2)
  }

  function handleDateSelect(e) {
    const date = e.target.value
    setSelectedDate(date)
    setSelectedSlot(null)
    if (selectedDoctor && date) {
      fetchSlots(selectedDoctor.id, date)
      setStep(3)
    }
  }

  async function handleReschedule() {
    if (!selectedSlot || !appointment) return
    setLoading(true)
    setError('')
    try {
      // Mark old appointment as Rescheduled
      await updateDoc(doc(db, 'appointments', appointment.id), {
        status: 'Rescheduled'
      })
      // Decrement old slot
      await updateDoc(doc(db, 'slots', appointment.slotId), {
        currentBookings: increment(-1)
      })
      // Create new appointment
      await addDoc(collection(db, 'appointments'), {
        userId: user.uid,
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.fullName,
        slotId: selectedSlot.id,
        appointmentDate: selectedDate,
        timeSlot: selectedSlot.timeLabel,
        status: 'Confirmed',
        createdAt: serverTimestamp()
      })
      // Increment new slot
      await updateDoc(doc(db, 'slots', selectedSlot.id), {
        currentBookings: increment(1)
      })
      router.push('/dashboard')
    } catch (err) {
      setError('Reschedule failed. Please try again.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-blue-50">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-900">MediCare</h1>
        <Link href="/dashboard" className="text-sm text-blue-600 hover:underline">
          Back to Dashboard
        </Link>
      </nav>

      <div className="max-w-2xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-2">Reschedule Appointment</h2>

        {appointment && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
            <p className="text-sm text-amber-700 font-medium">Current Appointment</p>
            <p className="text-sm text-amber-600">{appointment.doctorName} — {appointment.appointmentDate} at {appointment.timeSlot}</p>
          </div>
        )}

        <div className="flex items-center mb-6 space-x-2 text-sm">
          <span className={`px-3 py-1 rounded-full ${step >= 1 ? 'bg-blue-700 text-white' : 'bg-gray-200 text-gray-500'}`}>1. Doctor</span>
          <span>→</span>
          <span className={`px-3 py-1 rounded-full ${step >= 2 ? 'bg-blue-700 text-white' : 'bg-gray-200 text-gray-500'}`}>2. Date</span>
          <span>→</span>
          <span className={`px-3 py-1 rounded-full ${step >= 3 ? 'bg-blue-700 text-white' : 'bg-gray-200 text-gray-500'}`}>3. Slot</span>
        </div>

        {/* Step 1 - Select Doctor */}
        {step >= 1 && (
          <div className="bg-white rounded-2xl shadow p-6 mb-4">
            <h3 className="text-lg font-bold text-blue-900 mb-4">Select a Doctor</h3>
            <div className="space-y-3">
              {doctors.map((doctor) => (
                <div
                  key={doctor.id}
                  onClick={() => handleDoctorSelect(doctor)}
                  className={`border rounded-lg p-4 cursor-pointer transition hover:border-blue-500 ${selectedDoctor?.id === doctor.id ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}
                >
                  <p className="font-semibold text-blue-900">{doctor.fullName}</p>
                  <p className="text-sm text-gray-500">{doctor.specialization}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 2 - Select Date */}
        {step >= 2 && (
          <div className="bg-white rounded-2xl shadow p-6 mb-4">
            <h3 className="text-lg font-bold text-blue-900 mb-4">Select a Date</h3>
            <input
              type="date"
              value={selectedDate}
              onChange={handleDateSelect}
              min={new Date().toISOString().split('T')[0]}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Step 3 - Select Slot */}
        {step >= 3 && (
          <div className="bg-white rounded-2xl shadow p-6 mb-4">
            <h3 className="text-lg font-bold text-blue-900 mb-4">Select a Time Slot</h3>
            {slots.length === 0 ? (
              <p className="text-gray-500 text-sm">No slots available for this date.</p>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {slots.map((slot) => {
                  const isFull = slot.currentBookings >= slot.maxCapacity
                  return (
                    <button
                      key={slot.id}
                      onClick={() => !isFull && setSelectedSlot(slot)}
                      disabled={isFull}
                      className={`py-2 px-3 rounded-lg text-sm font-medium border transition ${
                        isFull
                          ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                          : selectedSlot?.id === slot.id
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-blue-900 border-blue-300 hover:bg-blue-50'
                      }`}
                    >
                      {slot.timeLabel}
                      {isFull && <span className="block text-xs">Full</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {selectedSlot && (
          <div className="bg-white rounded-2xl shadow p-6 mb-4">
            <h3 className="text-lg font-bold text-blue-900 mb-4">Confirm Reschedule</h3>
            <div className="space-y-2 mb-4">
              <p className="text-sm text-gray-600"><span className="font-medium">New Doctor:</span> {selectedDoctor?.fullName}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">New Date:</span> {selectedDate}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">New Time:</span> {selectedSlot?.timeLabel}</p>
            </div>

            {error && <p className="text-red-500 text-sm mb-2">{error}</p>}

            <button
              onClick={handleReschedule}
              disabled={loading}
              className="w-full bg-blue-700 text-white py-2 rounded-lg font-semibold hover:bg-blue-800 transition disabled:opacity-50"
            >
              {loading ? 'Rescheduling...' : 'Confirm Reschedule'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}