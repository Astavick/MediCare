import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { collection, getDocs, query, where, addDoc, doc, updateDoc, increment, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import Link from 'next/link'

export default function Book() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [doctors, setDoctors] = useState([])
  const [slots, setSlots] = useState([])
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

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
  }, [])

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

  async function handleBooking() {
    if (!selectedSlot) return
    setLoading(true)
    setError('')
    try {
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
      await updateDoc(doc(db, 'slots', selectedSlot.id), {
        currentBookings: increment(1)
      })
      setSuccess('Appointment booked successfully!')
      setStep(4)
    } catch (err) {
      setError('Booking failed. Please try again.')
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
        <h2 className="text-2xl font-bold text-blue-900 mb-2">Book Appointment</h2>

        <div className="flex items-center mb-6 space-x-2 text-sm">
          <span className={`px-3 py-1 rounded-full ${step >= 1 ? 'bg-blue-700 text-white' : 'bg-gray-200 text-gray-500'}`}>1. Doctor</span>
          <span>→</span>
          <span className={`px-3 py-1 rounded-full ${step >= 2 ? 'bg-blue-700 text-white' : 'bg-gray-200 text-gray-500'}`}>2. Date</span>
          <span>→</span>
          <span className={`px-3 py-1 rounded-full ${step >= 3 ? 'bg-blue-700 text-white' : 'bg-gray-200 text-gray-500'}`}>3. Slot</span>
          <span>→</span>
          <span className={`px-3 py-1 rounded-full ${step >= 4 ? 'bg-blue-700 text-white' : 'bg-gray-200 text-gray-500'}`}>4. Confirm</span>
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
                  <p className="text-sm text-gray-400">{doctor.availabilitySchedule}</p>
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

        {/* Step 4 - Confirm */}
        {selectedSlot && step === 3 && (
          <div className="bg-white rounded-2xl shadow p-6 mb-4">
            <h3 className="text-lg font-bold text-blue-900 mb-4">Confirm Booking</h3>
            <div className="space-y-2 mb-4">
              <p className="text-sm text-gray-600"><span className="font-medium">Doctor:</span> {selectedDoctor?.fullName}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">Date:</span> {selectedDate}</p>
              <p className="text-sm text-gray-600"><span className="font-medium">Time:</span> {selectedSlot?.timeLabel}</p>
            </div>

            {error && <p className="text-red-500 text-sm mb-2">{error}</p>}

            <button
              onClick={handleBooking}
              disabled={loading}
              className="w-full bg-blue-700 text-white py-2 rounded-lg font-semibold hover:bg-blue-800 transition disabled:opacity-50"
            >
              {loading ? 'Booking...' : 'Confirm Appointment'}
            </button>
          </div>
        )}

        {/* Success */}
        {step === 4 && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center">
            <p className="text-green-700 font-bold text-lg mb-2">Appointment Booked! ✓</p>
            <p className="text-green-600 text-sm mb-4">Your appointment has been confirmed.</p>
            <Link href="/dashboard" className="text-blue-700 font-medium hover:underline">
              Back to Dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}