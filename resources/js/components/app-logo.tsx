export default function AppLogo() {
    return (
        <>
            <div className="relative flex size-7 shrink-0 items-center justify-center text-foreground">
                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="truncate leading-none font-semibold tracking-tight">MOVARA</span>
            </div>
        </>
    );
}
