import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';

interface ServiceEntry {
  id: string;
  vehicle_id: string;
  user_id: string;
  type: "service" | "repair";
  date: string;
  mileage: number;
  workshop: string;
  comments: string;
  receipt_url?: string;
  created_at: string;
  updated_at: string;
}

interface Vehicle {
  id: string;
  registration_number: string;
  make?: string;
  model?: string;
  year?: number;
  current_mileage?: number;
}

export const exportToPDF = (vehicle: Vehicle, serviceEntries: ServiceEntry[]) => {
  const doc = new jsPDF();
  
  // Title
  doc.setFontSize(20);
  doc.text('Servicehistorik', 20, 30);
  
  // Vehicle info
  doc.setFontSize(14);
  doc.text(`Fordon: ${vehicle.registration_number}`, 20, 50);
  if (vehicle.make && vehicle.model) {
    doc.text(`${vehicle.make} ${vehicle.model}`, 20, 60);
  }
  if (vehicle.year) {
    doc.text(`År: ${vehicle.year}`, 20, 70);
  }
  if (vehicle.current_mileage) {
    doc.text(`Aktuell mätarställning: ${vehicle.current_mileage.toLocaleString()} km`, 20, 80);
  }
  
  // Export date
  doc.setFontSize(10);
  doc.text(`Exporterad: ${new Date().toLocaleDateString('sv-SE')}`, 20, 90);
  
  // Service entries
  doc.setFontSize(12);
  doc.text('Servicehistorik:', 20, 110);
  
  let yPosition = 130;
  const pageHeight = doc.internal.pageSize.height;
  
  serviceEntries.forEach((entry, index) => {
    // Check if we need a new page
    if (yPosition > pageHeight - 60) {
      doc.addPage();
      yPosition = 20;
    }
    
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text(`${index + 1}. ${entry.type === 'service' ? 'Service' : 'Reparation'} - ${new Date(entry.date).toLocaleDateString('sv-SE')}`, 20, yPosition);
    
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    yPosition += 10;
    
    doc.text(`Mätarställning: ${entry.mileage.toLocaleString()} km`, 25, yPosition);
    yPosition += 8;
    
    doc.text(`Verkstad: ${entry.workshop}`, 25, yPosition);
    yPosition += 8;
    
    if (entry.comments) {
      const splitComments = doc.splitTextToSize(`Kommentarer: ${entry.comments}`, 160);
      doc.text(splitComments, 25, yPosition);
      yPosition += splitComments.length * 5;
    }
    
    yPosition += 10; // Space between entries
  });
  
  // Save the PDF
  const fileName = `${vehicle.registration_number}_servicehistorik_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
};

export const exportToExcel = (vehicle: Vehicle, serviceEntries: ServiceEntry[]) => {
  // Create vehicle info sheet
  const vehicleData = [
    ['Fordonsinformation'],
    ['Registreringsnummer', vehicle.registration_number],
    ['Märke', vehicle.make || ''],
    ['Modell', vehicle.model || ''],
    ['År', vehicle.year || ''],
    ['Aktuell mätarställning', vehicle.current_mileage ? `${vehicle.current_mileage.toLocaleString()} km` : ''],
    ['Exporterad', new Date().toLocaleDateString('sv-SE')]
  ];
  
  // Create service entries data
  const serviceData = [
    ['Datum', 'Typ', 'Mätarställning (km)', 'Verkstad', 'Kommentarer', 'Kvitto'],
    ...serviceEntries.map(entry => [
      new Date(entry.date).toLocaleDateString('sv-SE'),
      entry.type === 'service' ? 'Service' : 'Reparation',
      entry.mileage.toLocaleString(),
      entry.workshop,
      entry.comments || '',
      entry.receipt_url ? 'Ja' : 'Nej'
    ])
  ];
  
  // Create workbook and worksheets
  const wb = XLSX.utils.book_new();
  
  const vehicleWs = XLSX.utils.aoa_to_sheet(vehicleData);
  const serviceWs = XLSX.utils.aoa_to_sheet(serviceData);
  
  // Set column widths
  vehicleWs['!cols'] = [
    { width: 20 },
    { width: 30 }
  ];
  
  serviceWs['!cols'] = [
    { width: 12 },
    { width: 12 },
    { width: 18 },
    { width: 25 },
    { width: 40 },
    { width: 8 }
  ];
  
  // Add worksheets to workbook
  XLSX.utils.book_append_sheet(wb, vehicleWs, 'Fordonsinformation');
  XLSX.utils.book_append_sheet(wb, serviceWs, 'Servicehistorik');
  
  // Save the Excel file
  const fileName = `${vehicle.registration_number}_servicehistorik_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(wb, fileName);
};