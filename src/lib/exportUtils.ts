import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import servicebokLogo from '@/assets/servicebok-logo-new.png';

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

// Helper to load image as base64
const loadImageAsBase64 = (src: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } else {
        reject(new Error('Could not get canvas context'));
      }
    };
    img.onerror = reject;
    img.src = src;
  });
};

export const exportToPDF = async (vehicle: Vehicle, serviceEntries: ServiceEntry[]) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  
  // Header background
  doc.setFillColor(30, 41, 59); // slate-800
  doc.rect(0, 0, pageWidth, 50, 'F');
  
  // Try to add logo
  try {
    const logoBase64 = await loadImageAsBase64(servicebokLogo);
    doc.addImage(logoBase64, 'PNG', 15, 8, 35, 35);
  } catch (e) {
    console.log('Could not load logo:', e);
  }
  
  // Title (positioned after logo)
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('Servicehistorik', 58, 28);
  
  // Subtitle
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`Exporterad ${new Date().toLocaleDateString('sv-SE')}`, 58, 38);
  
  // Vehicle info section
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Fordonsinformation', 20, 65);
  
  // Vehicle info box
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setFillColor(248, 250, 252); // slate-50
  doc.roundedRect(20, 70, pageWidth - 40, 40, 3, 3, 'FD');
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105); // slate-600
  
  let yPos = 83;
  const col1X = 25;
  const col2X = pageWidth / 2 + 10;
  
  // Left column
  doc.setFont('helvetica', 'bold');
  doc.text('Registreringsnummer:', col1X, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(vehicle.registration_number, col1X + 50, yPos);
  
  if (vehicle.make && vehicle.model) {
    doc.setFont('helvetica', 'bold');
    doc.text('Fordon:', col1X, yPos + 12);
    doc.setFont('helvetica', 'normal');
    doc.text(`${vehicle.make} ${vehicle.model}`, col1X + 50, yPos + 12);
  }
  
  // Right column
  if (vehicle.year) {
    doc.setFont('helvetica', 'bold');
    doc.text('Årsmodell:', col2X, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(String(vehicle.year), col2X + 35, yPos);
  }
  
  if (vehicle.current_mileage) {
    doc.setFont('helvetica', 'bold');
    doc.text('Mätarställning:', col2X, yPos + 12);
    doc.setFont('helvetica', 'normal');
    doc.text(`${vehicle.current_mileage.toLocaleString()} km`, col2X + 35, yPos + 12);
  }
  
  // Service entries section title
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Service & Reparationer', 20, 130);
  
  // Separate entries by type
  const services = serviceEntries.filter(e => e.type === 'service');
  const repairs = serviceEntries.filter(e => e.type === 'repair');
  
  let currentY = 140;
  
  // Services table
  if (services.length > 0) {
    doc.setFontSize(12);
    doc.setTextColor(34, 197, 94); // green-500
    doc.text(`Service (${services.length})`, 20, currentY);
    
    autoTable(doc, {
      startY: currentY + 5,
      head: [['Datum', 'Mätarställning', 'Verkstad', 'Kommentarer']],
      body: services.map(entry => [
        new Date(entry.date).toLocaleDateString('sv-SE'),
        `${entry.mileage.toLocaleString()} km`,
        entry.workshop,
        entry.comments || '-'
      ]),
      theme: 'striped',
      headStyles: {
        fillColor: [34, 197, 94], // green-500
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 10
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [51, 65, 85] // slate-700
      },
      alternateRowStyles: {
        fillColor: [240, 253, 244] // green-50
      },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 30 },
        2: { cellWidth: 40 },
        3: { cellWidth: 'auto' }
      },
      margin: { left: 20, right: 20 }
    });
    
    currentY = (doc as any).lastAutoTable.finalY + 15;
  }
  
  // Repairs table
  if (repairs.length > 0) {
    // Check if we need a new page
    if (currentY > doc.internal.pageSize.height - 60) {
      doc.addPage();
      currentY = 20;
    }
    
    doc.setFontSize(12);
    doc.setTextColor(239, 68, 68); // red-500
    doc.text(`Reparationer (${repairs.length})`, 20, currentY);
    
    autoTable(doc, {
      startY: currentY + 5,
      head: [['Datum', 'Mätarställning', 'Verkstad', 'Kommentarer']],
      body: repairs.map(entry => [
        new Date(entry.date).toLocaleDateString('sv-SE'),
        `${entry.mileage.toLocaleString()} km`,
        entry.workshop,
        entry.comments || '-'
      ]),
      theme: 'striped',
      headStyles: {
        fillColor: [239, 68, 68], // red-500
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 10
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [51, 65, 85] // slate-700
      },
      alternateRowStyles: {
        fillColor: [254, 242, 242] // red-50
      },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 30 },
        2: { cellWidth: 40 },
        3: { cellWidth: 'auto' }
      },
      margin: { left: 20, right: 20 }
    });
  }
  
  // Footer on each page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(
      `Sida ${i} av ${pageCount} | Genererad av Servicebok`,
      pageWidth / 2,
      doc.internal.pageSize.height - 10,
      { align: 'center' }
    );
  }
  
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
