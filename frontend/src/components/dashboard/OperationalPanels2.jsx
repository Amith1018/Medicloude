import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Download, FileUp, FlaskConical, Pill, Plus, Receipt } from 'lucide-react';
import { billingApi, labApi, opsApi, patientApi, pharmacyApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { DataTable } from '@/components/tables/DataTable';
import { LoadingSkeleton } from '@/components/common/StateViews';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/cn';

export function LaboratoryPanel({ canOrder = false, canProcess = false }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openOrder, setOpenOrder] = useState(false);
  const [reportTest, setReportTest] = useState(null);
  const [orderForm, setOrderForm] = useState({ patient_id: '', test_code: 'CBC-01', test_name: 'Complete Blood Count', priority: 'ROUTINE', fee: 500 });
  const [reportForm, setReportForm] = useState({ result_summary: '', reference_range: '', is_abnormal: false });
  const [uploadFile, setUploadFile] = useState(null);

  const testsQuery = useQuery({ queryKey: ['lab-tests'], queryFn: () => labApi.listTests({ per_page: 100 }) });
  const patientsQuery = useQuery({ queryKey: ['patients-lab'], queryFn: () => patientApi.list({ per_page: 100 }), enabled: canOrder });
  const docsQuery = useQuery({ queryKey: ['hospital-docs'], queryFn: () => opsApi.documents({ per_page: 100 }) });

  const orderMut = useMutation({
    mutationFn: (p) => labApi.orderTest(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-tests'] });
      setOpenOrder(false);
      toast({ title: 'Lab test ordered', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const sampleMut = useMutation({
    mutationFn: ({ id, status }) => labApi.updateSampleStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-tests'] });
      toast({ title: 'Sample status updated', variant: 'success' });
    },
  });

  const reportMut = useMutation({
    mutationFn: async ({ test, payload, file }) => {
      const res = await labApi.submitReport(test.id, payload);
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('category', 'LAB_REPORT');
        fd.append('patient_id', String(test.patient_id));
        fd.append('resource_id', String(test.id));
        await opsApi.uploadDocument(fd);
      }
      return res;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-tests'] });
      qc.invalidateQueries({ queryKey: ['hospital-docs'] });
      setReportTest(null);
      setUploadFile(null);
      toast({ title: 'Lab report published', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Failed to publish report', description: extractErrorMessage(e), variant: 'error' }),
  });

  const docs = docsQuery.data?.data || [];

  const handleDownload = async (testId) => {
    const doc = docs.find((d) => d.category === 'LAB_REPORT' && d.resource_id === testId);
    if (!doc) {
      toast({ title: 'No attachment uploaded', variant: 'default' });
      return;
    }
    try {
      const res = await opsApi.downloadUrl(doc.id);
      const url = res.data.url;
      window.open(url.startsWith('/api') ? url.replace('/api/v1', import.meta.env.VITE_API_BASE_URL || '/api/v1') : url, '_blank');
    } catch (e) {
      toast({ title: 'Download failed', description: extractErrorMessage(e), variant: 'error' });
    }
  };

  return (
    <div className="space-y-4">
      {testsQuery.isLoading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          columns={[
            { header: 'Code', accessor: 'test_code', render: (r) => <span className="font-mono text-xs">{r.test_code}</span> },
            { header: 'Test Name', accessor: 'test_name', render: (r) => <span className="font-medium">{r.test_name}</span> },
            { header: 'Patient', accessor: 'patient_name' },
            { header: 'Sample', accessor: 'sample_status', render: (r) => <Badge variant={statusVariant(r.sample_status)}>{r.sample_status}</Badge> },
            { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
            { header: 'Result', render: (r) => r.report ? <span className="text-xs">{r.report.result_summary}</span> : 'Pending' },
            {
              header: 'Actions',
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  {canProcess && r.sample_status === 'PENDING_COLLECTION' && (
                    <Button size="sm" variant="outline" onClick={() => sampleMut.mutate({ id: r.id, status: 'COLLECTED' })}>
                      Collect Sample
                    </Button>
                  )}
                  {canProcess && r.status !== 'COMPLETED' && (
                    <Button size="sm" onClick={() => setReportTest(r)}>
                      <FileUp className="h-3.5 w-3.5" /> Enter Result
                    </Button>
                  )}
                  {r.report?.has_attachment && (
                    <Button size="sm" variant="outline" onClick={() => handleDownload(r.id)}>
                      <Download className="h-3.5 w-3.5" /> Report
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
          data={testsQuery.data?.data || []}
          actions={canOrder && <Button onClick={() => setOpenOrder(true)}><FlaskConical className="h-4 w-4" /> Order Lab Test</Button>}
        />
      )}

      <Dialog open={openOrder} onOpenChange={setOpenOrder}>
        <DialogContent title="Order Laboratory Test">
          <form onSubmit={(e) => { e.preventDefault(); orderMut.mutate({ ...orderForm, patient_id: Number(orderForm.patient_id), fee: Number(orderForm.fee) }); }} className="space-y-3">
            <div>
              <Label>Patient</Label>
              <Select value={orderForm.patient_id} onChange={(e) => setOrderForm({ ...orderForm, patient_id: e.target.value })} required>
                <option value="">Select patient...</option>
                {(patientsQuery.data?.data || []).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.mrn})</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Test Code</Label><Input value={orderForm.test_code} onChange={(e) => setOrderForm({ ...orderForm, test_code: e.target.value })} required /></div>
              <div><Label>Priority</Label><Select value={orderForm.priority} onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}><option>ROUTINE</option><option>URGENT</option><option>STAT</option></Select></div>
            </div>
            <div><Label>Test Name</Label><Input value={orderForm.test_name} onChange={(e) => setOrderForm({ ...orderForm, test_name: e.target.value })} required /></div>
            <div><Label>Fee (INR)</Label><Input type="number" value={orderForm.fee} onChange={(e) => setOrderForm({ ...orderForm, fee: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenOrder(false)}>Cancel</Button>
              <Button type="submit">Submit Order</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reportTest)} onOpenChange={(o) => !o && setReportTest(null)}>
        <DialogContent title={`Enter Lab Result — ${reportTest?.test_name}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reportMut.mutate({ test: reportTest, payload: reportForm, file: uploadFile });
            }}
            className="space-y-3"
          >
            <div><Label>Result Summary</Label><Textarea value={reportForm.result_summary} onChange={(e) => setReportForm({ ...reportForm, result_summary: e.target.value })} required /></div>
            <div><Label>Reference Range</Label><Input value={reportForm.reference_range} onChange={(e) => setReportForm({ ...reportForm, reference_range: e.target.value })} /></div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={reportForm.is_abnormal} onChange={(e) => setReportForm({ ...reportForm, is_abnormal: e.target.checked })} />
              Mark result as abnormal / flag for physician
            </label>
            <div>
              <Label>Attach PDF / Image Report (Encrypted S3/Vault)</Label>
              <Input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setReportTest(null)}>Cancel</Button>
              <Button type="submit" disabled={reportMut.isPending}>Publish Report</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PharmacyPanel({ canManageStock = false, canCreateRx = false, canDispense = false, showInventory = true }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openMed, setOpenMed] = useState(false);
  const [openRx, setOpenRx] = useState(false);
  const [medForm, setMedForm] = useState({ sku: '', name: '', generic_name: '', stock_quantity: 100, reorder_level: 20, unit_price: 10, expiry_date: '' });
  const [rxForm, setRxForm] = useState({ patient_id: '', diagnosis: '', medicine_id: '', dosage: '500mg', frequency: 'Once daily', duration_days: 5, quantity_prescribed: 5 });

  const medsQuery = useQuery({ queryKey: ['medicines'], queryFn: () => pharmacyApi.listMedicines({ per_page: 100 }), enabled: showInventory });
  const rxQuery = useQuery({ queryKey: ['prescriptions'], queryFn: () => pharmacyApi.listPrescriptions({ per_page: 100 }) });
  const patientsQuery = useQuery({ queryKey: ['patients-rx'], queryFn: () => patientApi.list({ per_page: 100 }), enabled: canCreateRx });

  const addMedMut = useMutation({
    mutationFn: (p) => pharmacyApi.createMedicine(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medicines'] });
      setOpenMed(false);
      toast({ title: 'Medicine added', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const addRxMut = useMutation({
    mutationFn: (p) => pharmacyApi.createPrescription(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prescriptions'] });
      setOpenRx(false);
      toast({ title: 'Prescription created', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const dispenseMut = useMutation({
    mutationFn: ({ rxId, items }) => pharmacyApi.dispense(rxId, items),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prescriptions'] });
      qc.invalidateQueries({ queryKey: ['medicines'] });
      toast({ title: 'Medication dispensed & inventory updated', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Dispense failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const meds = medsQuery.data?.data || [];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold mb-3">Prescriptions</h3>
        <DataTable
          columns={[
            { header: 'Rx #', render: (r) => <span className="font-mono text-xs">RX-{r.id}</span> },
            { header: 'Patient', accessor: 'patient_name' },
            { header: 'Doctor', accessor: 'doctor_name' },
            { header: 'Diagnosis', accessor: 'diagnosis' },
            {
              header: 'Items',
              render: (r) => (
                <div className="text-xs space-y-0.5">
                  {(r.items || []).map((it) => (
                    <p key={it.id}>{it.medicine_name} ({it.dosage}) — {it.quantity_dispensed}/{it.quantity_prescribed}</p>
                  ))}
                </div>
              ),
            },
            { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
            ...(canDispense
              ? [
                  {
                    header: 'Action',
                    render: (r) =>
                      r.status !== 'DISPENSED' && (
                        <Button
                          size="sm"
                          onClick={() => {
                            const items = (r.items || [])
                              .filter((it) => it.quantity_prescribed > it.quantity_dispensed)
                              .map((it) => ({
                                prescription_item_id: it.id,
                                quantity: it.quantity_prescribed - it.quantity_dispensed,
                              }));
                            if (items.length) dispenseMut.mutate({ rxId: r.id, items });
                          }}
                        >
                          Dispense All
                        </Button>
                      ),
                  },
                ]
              : []),
          ]}
          data={rxQuery.data?.data || []}
          actions={canCreateRx && <Button onClick={() => setOpenRx(true)}><Plus className="h-4 w-4" /> New Prescription</Button>}
        />
      </div>

      {showInventory && (
        <div>
          <h3 className="text-base font-semibold mb-3">Medicine Inventory & Expiry</h3>
          <DataTable
            columns={[
              { header: 'SKU', accessor: 'sku', render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
              { header: 'Medicine', accessor: 'name', render: (r) => <span className="font-medium">{r.name}</span> },
              {
                header: 'Stock',
                render: (r) => (
                  <div className="flex items-center gap-2">
                    <span>{r.stock_quantity}</span>
                    {r.is_low_stock && <Badge variant="destructive">Low Stock</Badge>}
                  </div>
                ),
              },
              { header: 'Unit Price', render: (r) => formatCurrency(r.unit_price) },
              { header: 'Expiry', render: (r) => formatDate(r.expiry_date) },
            ]}
            data={meds}
            actions={canManageStock && <Button onClick={() => setOpenMed(true)}><Pill className="h-4 w-4" /> Add Medicine</Button>}
          />
        </div>
      )}

      <Dialog open={openMed} onOpenChange={setOpenMed}>
        <DialogContent title="Add Medicine to Pharmacy Stock">
          <form onSubmit={(e) => { e.preventDefault(); addMedMut.mutate({ ...medForm, stock_quantity: Number(medForm.stock_quantity), reorder_level: Number(medForm.reorder_level), unit_price: Number(medForm.unit_price) }); }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>SKU</Label><Input value={medForm.sku} onChange={(e) => setMedForm({ ...medForm, sku: e.target.value })} required /></div>
              <div><Label>Expiry Date</Label><Input type="date" value={medForm.expiry_date} onChange={(e) => setMedForm({ ...medForm, expiry_date: e.target.value })} /></div>
            </div>
            <div><Label>Medicine Name</Label><Input value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} required /></div>
            <div className="grid grid-cols-3 gap-2">
              <div><Label>Stock Qty</Label><Input type="number" value={medForm.stock_quantity} onChange={(e) => setMedForm({ ...medForm, stock_quantity: e.target.value })} required /></div>
              <div><Label>Reorder Level</Label><Input type="number" value={medForm.reorder_level} onChange={(e) => setMedForm({ ...medForm, reorder_level: e.target.value })} required /></div>
              <div><Label>Unit Price</Label><Input type="number" step="0.01" value={medForm.unit_price} onChange={(e) => setMedForm({ ...medForm, unit_price: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenMed(false)}>Cancel</Button>
              <Button type="submit">Add Medicine</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openRx} onOpenChange={setOpenRx}>
        <DialogContent title="Create Prescription">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addRxMut.mutate({
                patient_id: Number(rxForm.patient_id),
                diagnosis: rxForm.diagnosis,
                items: [
                  {
                    medicine_id: Number(rxForm.medicine_id),
                    dosage: rxForm.dosage,
                    frequency: rxForm.frequency,
                    duration_days: Number(rxForm.duration_days),
                    quantity_prescribed: Number(rxForm.quantity_prescribed),
                  },
                ],
              });
            }}
            className="space-y-3"
          >
            <div>
              <Label>Patient</Label>
              <Select value={rxForm.patient_id} onChange={(e) => setRxForm({ ...rxForm, patient_id: e.target.value })} required>
                <option value="">Select patient...</option>
                {(patientsQuery.data?.data || []).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.mrn})</option>)}
              </Select>
            </div>
            <div><Label>Diagnosis</Label><Input value={rxForm.diagnosis} onChange={(e) => setRxForm({ ...rxForm, diagnosis: e.target.value })} required /></div>
            <div>
              <Label>Medicine</Label>
              <Select value={rxForm.medicine_id} onChange={(e) => setRxForm({ ...rxForm, medicine_id: e.target.value })} required>
                <option value="">Select medicine...</option>
                {meds.map((m) => <option key={m.id} value={m.id}>{m.name} (Stock: {m.stock_quantity})</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div><Label>Dosage</Label><Input value={rxForm.dosage} onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })} required /></div>
              <div><Label>Frequency</Label><Input value={rxForm.frequency} onChange={(e) => setRxForm({ ...rxForm, frequency: e.target.value })} required /></div>
              <div><Label>Quantity</Label><Input type="number" value={rxForm.quantity_prescribed} onChange={(e) => setRxForm({ ...rxForm, quantity_prescribed: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenRx(false)}>Cancel</Button>
              <Button type="submit">Issue Prescription</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function BillingPanel({ canCreateInvoice = false, canRecordPayment = false }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openInv, setOpenInv] = useState(false);
  const [payInvoice, setPayInvoice] = useState(null);
  const [invForm, setInvForm] = useState({ patient_id: '', description: 'Consultation & Services', category: 'CONSULTATION', unit_price: 1000, quantity: 1 });
  const [payForm, setPayForm] = useState({ amount: 0, payment_method: 'SANDBOX_CARD' });

  const invoicesQuery = useQuery({ queryKey: ['invoices'], queryFn: () => billingApi.listInvoices({ per_page: 100 }) });
  const paymentsQuery = useQuery({ queryKey: ['payments'], queryFn: () => billingApi.listPayments({ per_page: 100 }) });
  const patientsQuery = useQuery({ queryKey: ['patients-bill'], queryFn: () => patientApi.list({ per_page: 100 }), enabled: canCreateInvoice });

  const createInvMut = useMutation({
    mutationFn: (p) => billingApi.createInvoice(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      setOpenInv(false);
      toast({ title: 'Invoice created', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const payMut = useMutation({
    mutationFn: (p) => billingApi.recordPayment(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['payments'] });
      setPayInvoice(null);
      toast({ title: 'Sandbox payment recorded & receipt generated', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Payment failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold mb-3">Invoices</h3>
        <DataTable
          columns={[
            { header: 'Invoice #', accessor: 'invoice_number', render: (r) => <span className="font-mono text-xs font-semibold">{r.invoice_number}</span> },
            { header: 'Patient', accessor: 'patient_name' },
            { header: 'Total', render: (r) => formatCurrency(r.total_amount) },
            { header: 'Paid', render: (r) => formatCurrency(r.paid_amount) },
            { header: 'Balance', render: (r) => <span className="font-semibold">{formatCurrency(r.balance_due)}</span> },
            { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
            ...(canRecordPayment
              ? [
                  {
                    header: 'Action',
                    render: (r) =>
                      r.balance_due > 0 && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setPayInvoice(r);
                            setPayForm({ amount: r.balance_due, payment_method: 'SANDBOX_CARD' });
                          }}
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Record Payment
                        </Button>
                      ),
                  },
                ]
              : []),
          ]}
          data={invoicesQuery.data?.data || []}
          actions={canCreateInvoice && <Button onClick={() => setOpenInv(true)}><Receipt className="h-4 w-4" /> Create Invoice</Button>}
        />
      </div>

      <div>
        <h3 className="text-base font-semibold mb-3">Payment Receipts (Test / Sandbox Mode)</h3>
        <DataTable
          columns={[
            { header: 'Receipt #', accessor: 'receipt_number', render: (r) => <span className="font-mono text-xs font-semibold">{r.receipt_number}</span> },
            { header: 'Invoice #', accessor: 'invoice_number' },
            { header: 'Patient', accessor: 'patient_name' },
            { header: 'Amount', render: (r) => formatCurrency(r.amount) },
            { header: 'Method', render: (r) => <Badge variant="secondary">{r.payment_method}</Badge> },
            { header: 'Paid At', render: (r) => formatDateTime(r.paid_at) },
          ]}
          data={paymentsQuery.data?.data || []}
        />
      </div>

      <Dialog open={openInv} onOpenChange={setOpenInv}>
        <DialogContent title="Create Patient Invoice">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createInvMut.mutate({
                patient_id: Number(invForm.patient_id),
                items: [
                  {
                    description: invForm.description,
                    category: invForm.category,
                    quantity: Number(invForm.quantity),
                    unit_price: Number(invForm.unit_price),
                  },
                ],
              });
            }}
            className="space-y-3"
          >
            <div>
              <Label>Patient</Label>
              <Select value={invForm.patient_id} onChange={(e) => setInvForm({ ...invForm, patient_id: e.target.value })} required>
                <option value="">Select patient...</option>
                {(patientsQuery.data?.data || []).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.mrn})</option>)}
              </Select>
            </div>
            <div><Label>Item Description</Label><Input value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Quantity</Label><Input type="number" value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })} required /></div>
              <div><Label>Unit Price (INR)</Label><Input type="number" value={invForm.unit_price} onChange={(e) => setInvForm({ ...invForm, unit_price: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenInv(false)}>Cancel</Button>
              <Button type="submit">Generate Invoice</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(payInvoice)} onOpenChange={(o) => !o && setPayInvoice(null)}>
        <DialogContent title={`Record Sandbox Payment — ${payInvoice?.invoice_number}`} description="Test/sandbox payment tracking only. No live card charging.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              payMut.mutate({
                invoice_id: payInvoice.id,
                amount: Number(payForm.amount),
                payment_method: payForm.payment_method,
              });
            }}
            className="space-y-3"
          >
            <div><Label>Amount (Balance: {formatCurrency(payInvoice?.balance_due)})</Label><Input type="number" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required /></div>
            <div>
              <Label>Payment Method</Label>
              <Select value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}>
                <option value="SANDBOX_CARD">Sandbox Card</option>
                <option value="UPI_SANDBOX">UPI Sandbox</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="INSURANCE">Insurance</option>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPayInvoice(null)}>Cancel</Button>
              <Button type="submit">Record Payment</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
