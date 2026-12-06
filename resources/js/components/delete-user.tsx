import { useForm } from '@inertiajs/react';
import { FormEventHandler, useRef } from 'react';

import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm({ password: '' });

    const deleteUser: FormEventHandler = (e) => {
        e.preventDefault();

        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        clearErrors();
        reset();
    };

    return (
        <Card className="border-destructive/30">
            <CardHeader>
                <CardTitle>Hapus Akun</CardTitle>
                <CardDescription>Hapus akun Anda beserta seluruh data terkait secara permanen.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="border-destructive/25 bg-destructive/5 space-y-4 rounded-xl border p-4">
                    <div className="text-destructive space-y-0.5">
                        <p className="text-sm font-medium">Peringatan</p>
                        <p className="text-xs opacity-90">Tindakan ini tidak dapat dibatalkan. Pastikan tidak ada transaksi aktif sebelum melanjutkan.</p>
                    </div>

                    <Dialog>
                        <DialogTrigger asChild>
                            <Button variant="destructive">Hapus Akun</Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogTitle>Yakin ingin menghapus akun Anda?</DialogTitle>
                            <DialogDescription>
                                Setelah akun dihapus, seluruh data dan sumber daya terkait akan terhapus permanen. Masukkan kata sandi Anda untuk mengonfirmasi penghapusan akun.
                            </DialogDescription>
                            <form className="space-y-6" onSubmit={deleteUser}>
                                <div className="grid gap-2">
                                    <Label htmlFor="password" className="sr-only">
                                        Kata Sandi
                                    </Label>

                                    <Input
                                        id="password"
                                        type="password"
                                        name="password"
                                        ref={passwordInput}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="Kata sandi"
                                        autoComplete="current-password"
                                    />

                                    <InputError message={errors.password} />
                                </div>

                                <DialogFooter>
                                    <DialogClose asChild>
                                        <Button variant="secondary" onClick={closeModal}>
                                            Batal
                                        </Button>
                                    </DialogClose>

                                    <Button variant="destructive" disabled={processing} asChild>
                                        <button type="submit">Hapus Akun</button>
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardContent>
        </Card>
    );
}
