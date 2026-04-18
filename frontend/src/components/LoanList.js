import React from 'react';

function LoanList({ loans, payInterest }) {
  return (
    <div className="loan-list">
      <h2>Loan List</h2>
      <table>
        <thead>
          <tr>
            <th>Person</th>
            <th>Amount Given</th>
            <th>Interest Rate (%)</th>
            <th>Next Interest Due</th>
            <th>Total Amount</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {loans.map(loan => (
            <tr key={loan._id}>
              <td>{loan.personName}</td>
              <td>₹{loan.amountGiven.toFixed(2)}</td>
              <td>{loan.interestRate}%</td>
              <td>{new Date(loan.nextInterestDate).toLocaleDateString()}</td>
              <td>₹{loan.totalAmount.toFixed(2)}</td>
              <td>
                <button onClick={() => payInterest(loan._id)}>Pay Interest</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default LoanList;
