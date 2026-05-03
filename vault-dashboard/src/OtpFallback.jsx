import React, { useState } from 'react';
import { Mail, KeyRound, ArrowRight } from 'lucide-react';

export default function OtpFallback({ onUnlock }) {
  const [step, setStep] = useState('request'); // 'request' | 'verify'
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  
  const userEmail = "sahilgadam07@gmail.com"; 

  /* ========================================================
     LOCKED LOGIC - DO NOT MODIFY
     ======================================================== */
  const handleRequestOTP = async () => {
    setLoading(true);
    try {
      const response = await fetch('http://localhost:3000/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail })
      });
      
      if (response.ok) {
        setStep('verify');
      } else {
        alert("Failed to send OTP. Check backend logs.");
      }
    } catch (error) {
      console.error(error);
      alert("Server error. Is the backend running on port 3000?");
    }
    setLoading(false);
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      alert("Please enter a 6-digit OTP.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:3000/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, otp })
      });
      
      const data = await response.json();
      
      if (data.success) {
        onUnlock(); 
      } else {
        alert("Invalid or expired OTP.");
      }
    } catch (error) {
      console.error(error);
      alert("Verification failed.");
    }
    setLoading(false);
  };
  /* ======================================================== */

  return (
    <div className="alt-access-container">
      
      {/* Structural Divider */}
      <div className="alt-access-divider">
        <span>Alternative Access</span>
      </div>
      
      {/* State 1: Request Button */}
      {step === 'request' ? (
        <button 
          onClick={handleRequestOTP} 
          disabled={loading}
          className="otp-button"
        >
          <Mail size={16} className={loading ? "icon-spin" : ""} />
          <span>{loading ? "Transmitting..." : "Send OTP via Email"}</span>
        </button>
      ) : (
        
      /* State 2: Verification Panel */
        <div className="otp-verify-panel">
          <div className="otp-status-msg">
             <div className="status-dot" />
             Transmission Successful
          </div>
          
          <div className="otp-input-wrapper">
            <KeyRound size={16} className="input-icon" />
            <input 
              type="text" 
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} // Enforces numbers visually
              placeholder="000000" 
              maxLength={6}
              className="otp-input"
            />
          </div>
          
          <button 
            onClick={handleVerifyOTP} 
            disabled={loading || otp.length !== 6}
            className="otp-verify-btn"
          >
            <span>{loading ? "Verifying..." : "Override Lock"}</span>
            {!loading && <ArrowRight size={16} />}
          </button>
        </div>
      )}
    </div>
  );
}