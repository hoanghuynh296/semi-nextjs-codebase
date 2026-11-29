import { useEffect, useRef, useState } from "react";
import { Avatar, Button } from "@semi/ui";

export default function AvatarProfile() {
  const [photo, setPhoto] = useState<string>();
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-fit">
        <span aria-hidden>
          <Avatar name="Đặng Minh Anh" src={photo} size="2xl" />
        </span>
        <Button iconOnly icon="camera" size="sm" shape="round" variant="inverse" aria-label="Đổi ảnh đại diện" className="absolute -bottom-1 -right-1" onClick={() => picker.current?.click()} />
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) setPhoto(URL.createObjectURL(file));
            e.target.value = "";
          }}
        />
      </div>
      <div className="min-w-0">
        <p className="text-section font-medium text-strong">Đặng Minh Anh</p>
        <p className="text-ui text-muted">Quản lý kho</p>
      </div>
    </div>
  );
}
