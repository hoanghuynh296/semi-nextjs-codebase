import { DescriptionItem, DescriptionList, PageSection } from "@semi/ui";

export default function DescriptionListOrder() {
  return (
    <div className="flex flex-col gap-section">
      <PageSection title="Đơn hàng">
        <DescriptionList label="Chi tiết đơn hàng">
          <DescriptionItem term="Mã đơn">DH-2026-0412</DescriptionItem>
          <DescriptionItem term="Khách hàng">Công ty TNHH Vạn Phát</DescriptionItem>
          <DescriptionItem term="Tổng tiền" numeric>
            48.200.000 ₫
          </DescriptionItem>
          <DescriptionItem term="Số lượng" numeric>
            {0}
          </DescriptionItem>
          <DescriptionItem term="Ghi chú" />
          <DescriptionItem term="Mã giảm giá">{null}</DescriptionItem>
          <DescriptionItem term="Bảo hành">{false}</DescriptionItem>
          <DescriptionItem term="Người duyệt">{""}</DescriptionItem>
          <DescriptionItem term="Liên kết theo dõi">
            https://example.com/tracking/DH20260412VANPHATXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
          </DescriptionItem>
        </DescriptionList>
      </PageSection>
      <PageSection title="Giao hàng">
        <DescriptionList label="Thông tin giao hàng" card={false}>
          <DescriptionItem term="Địa chỉ">12 Nguyễn Huệ, Quận 1</DescriptionItem>
          <DescriptionItem term="Email">van.phat@example.com</DescriptionItem>
        </DescriptionList>
      </PageSection>
      <PageSection title="Thanh toán">
        <DescriptionList label="Thông tin thanh toán" labelWidth="lg">
          <DescriptionItem term="Phương thức">Chuyển khoản</DescriptionItem>
          <DescriptionItem term="Hạn thanh toán" numeric>
            30/12/2026
          </DescriptionItem>
        </DescriptionList>
      </PageSection>
    </div>
  );
}
