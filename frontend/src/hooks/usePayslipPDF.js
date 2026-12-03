import { useRef } from 'react'

export function usePayslipPDF() {
  const payslipRef = useRef(null)

  const downloadPDF = async (employee, record) => {
    const element = payslipRef.current
    if (!element) return

    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ])

    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    })

    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF('p', 'mm', 'a4')
    const pdfWidth = pdf.internal.pageSize.getWidth()
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width

    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
    pdf.save(`Payslip-${employee}-${record}.pdf`)
  }

  return { payslipRef, downloadPDF }
}
