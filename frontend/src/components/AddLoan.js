import React, { useMemo, useState } from 'react';
import { UserPlus } from 'lucide-react';

function addCalendarMonths(dateInput, months) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return new Date(dateInput);

  const day = date.getDate();
  const target = new Date(date);
  target.setDate(1);
  target.setMonth(target.getMonth() + months);

  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, maxDay));
  return target;
}

function AddLoan({ addLoan, existingPersonNames = [], onAdded }) {
  const toLocalInputValue = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const getDefaultFormData = () => {
    const defaultStartDate = new Date();
    const defaultNextInterest = addCalendarMonths(defaultStartDate, 1);
    return {
      personName: '',
      amountGiven: '',
      interestRate: '',
      contact: '',
      startDate: toLocalInputValue(defaultStartDate),
      nextInterestDate: toLocalInputValue(defaultNextInterest)
    };
  };

  const [formData, setFormData] = useState(getDefaultFormData);
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);

  const filteredNameSuggestions = useMemo(() => {
    const query = formData.personName.trim().toLowerCase();
    if (!query) return existingPersonNames.slice(0, 6);
    return existingPersonNames
      .filter((name) => name.toLowerCase().includes(query))
      .slice(0, 6);
  }, [existingPersonNames, formData.personName]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'startDate') {
      const parsedStart = new Date(value);
      const autoNext = Number.isNaN(parsedStart.getTime())
        ? formData.nextInterestDate
        : toLocalInputValue(addCalendarMonths(parsedStart, 1));
      setFormData({ ...formData, startDate: value, nextInterestDate: autoNext });
      return;
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const success = await addLoan({
      ...formData,
      amountGiven: parseFloat(formData.amountGiven),
      interestRate: parseFloat(formData.interestRate),
      startDate: new Date(formData.startDate).toISOString(),
      nextInterestDate: new Date(formData.nextInterestDate).toISOString()
    });
    if (success) {
      setFormData(getDefaultFormData());
      setShowNameSuggestions(false);
      if (onAdded) onAdded();
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <h5 className="mb-0 d-flex align-items-center">
          <UserPlus className="me-2" size={20} />
          Add New Loan
        </h5>
      </div>
      <div className="card-body">
        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-6">
              <label htmlFor="personName" className="form-label">Person's Name</label>
              <div className="position-relative">
                <input
                  type="text"
                  className="form-control"
                  id="personName"
                  name="personName"
                  autoComplete="off"
                  value={formData.personName}
                  onFocus={() => setShowNameSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowNameSuggestions(false), 120)}
                  onChange={handleChange}
                  required
                />
                {showNameSuggestions && filteredNameSuggestions.length > 0 && (
                  <div className="name-suggestions shadow-sm">
                    {filteredNameSuggestions.map((name) => (
                      <button
                        key={name}
                        type="button"
                        className="name-suggestion-item"
                        onMouseDown={() => {
                          setFormData({ ...formData, personName: name });
                          setShowNameSuggestions(false);
                        }}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-md-6">
              <label htmlFor="amountGiven" className="form-label">Amount Given (₹)</label>
              <input
                type="number"
                className="form-control"
                id="amountGiven"
                name="amountGiven"
                value={formData.amountGiven}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="interestRate" className="form-label">Monthly Interest Rate (%)</label>
              <input
                type="number"
                className="form-control"
                id="interestRate"
                name="interestRate"
                value={formData.interestRate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="contact" className="form-label">Contact Info</label>
              <input
                type="text"
                className="form-control"
                id="contact"
                name="contact"
                value={formData.contact}
                onChange={handleChange}
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="startDate" className="form-label">Loan Start Date & Time</label>
              <input
                type="datetime-local"
                className="form-control"
                id="startDate"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="nextInterestDate" className="form-label">Next Interest Date & Time</label>
              <input
                type="datetime-local"
                className="form-control"
                id="nextInterestDate"
                name="nextInterestDate"
                value={formData.nextInterestDate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-12">
              <button type="submit" className="btn btn-primary w-100">Save Loan</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddLoan;
