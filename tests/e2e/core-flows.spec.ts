import { expect, test } from '@playwright/test';

test.describe('Oruva Core E2E Smoke Suite', () => {
  test('phủ 5 luồng cốt lõi: Auth & Onboarding, Flexible Habits & Undo, Habits Filter/Archive, Insights & AI Coach, Settings & Profile', async ({
    page,
  }) => {
    const uniqueEmail = `e2e-${Date.now()}@oruva.test`;
    const password = 'OruvaE2ePassword123!';

    // 1. Landing -> Đăng ký -> Onboarding Wizard 3 bước
    await page.goto('/');
    await expect(page.getByText('Smart Streak & Lá chắn bảo vệ')).toBeVisible();

    await page.goto('/register');
    await page.getByLabel('Tên hiển thị').fill('Asuna E2E');
    await page.getByLabel('Email').fill(uniqueEmail);
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Bước 1/3')).toBeVisible();
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await expect(page.getByText('Bước 2/3')).toBeVisible();
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await expect(page.getByText('Bước 3/3')).toBeVisible();
    await page.getByRole('button', { name: 'Bắt đầu ngay' }).click();

    await expect(page.getByText('Bước 3/3')).toBeHidden();

    // 2. Tạo thói quen linh hoạt (weekly_target + measurable at_most) & Check-in + Undo Toast
    await page.getByRole('button', { name: 'Tạo mới' }).click();
    await page.getByLabel('Tên thói quen').fill('Đọc sách E2E');
    await page.getByRole('button', { name: 'Mục tiêu tuần', exact: true }).click();
    await page.getByRole('button', { name: 'Học tập', exact: true }).click();
    await page.getByRole('button', { name: 'Tạo thói quen', exact: true }).click();
    await expect(page.getByText('Đọc sách E2E', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Tạo mới' }).click();
    await page.getByLabel('Tên thói quen').fill('Giới hạn cà phê E2E');
    await page.getByRole('radio', { name: 'Đếm theo số lượng' }).click();
    await page.getByRole('radio', { name: 'Giới hạn tối đa (≤)' }).click();
    await page.getByLabel('Mục tiêu/ngày', { exact: true }).fill('2');
    await page.getByLabel('Đơn vị', { exact: true }).fill('ly');
    await page.getByLabel('Mỗi lần bấm +', { exact: true }).fill('1');
    await page.locator('button', { hasText: /^Sức khỏe$/ }).click();
    await page.getByRole('button', { name: 'Tạo thói quen', exact: true }).click();
    await expect(page.getByText('Giới hạn cà phê E2E', { exact: true })).toBeVisible();

    // Check-in thói quen weekly_target -> thấy badge 1/3 tuần -> bấm Hoàn tác -> về 0/3 tuần
    await expect(page.getByText('0/3 tuần')).toBeVisible();
    await page.getByRole('button', { name: 'Đánh dấu hoàn thành Đọc sách E2E' }).click();
    await expect(page.getByText('1/3 tuần')).toBeVisible();

    const undoButton = page.getByRole('button', { name: 'Hoàn tác' });
    await expect(undoButton).toBeVisible();
    await undoButton.click();
    await expect(page.getByText('0/3 tuần')).toBeVisible();

    // Check-in lại để có dữ liệu hoạt động cho /insights (cộng 1 ly cho thói quen at_most đang active)
    await page.getByRole('button', { name: 'Cộng 1 ly cho Giới hạn cà phê E2E' }).click();
    await expect(page.getByText('1 / ≤ 2 ly')).toBeVisible();

    // 3. Quản lý thói quen (/habits): tìm kiếm, lọc theo nhóm, lưu trữ & xem tab Đã lưu trữ
    await page.goto('/habits');
    await expect(page.getByRole('heading', { name: 'Thói quen của bạn' })).toBeVisible();

    await page.getByRole('button', { name: 'Học tập' }).click();
    await expect(page.getByText('Đọc sách E2E', { exact: true })).toBeVisible();
    await expect(page.getByText('Giới hạn cà phê E2E')).toBeHidden();

    await page.getByLabel('Tìm thói quen').fill('Đọc sách E2E');
    await expect(page.getByText('Đọc sách E2E', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Lưu trữ Đọc sách E2E' }).click();
    await page.getByRole('button', { name: 'Đặt lại bộ lọc' }).click();
    await page.getByRole('tab', { name: /Đã lưu trữ/ }).click();
    await expect(page.getByText('Đọc sách E2E', { exact: true })).toBeVisible();

    // 4. Thống kê & AI Coach (/insights): Heatmap, AI Coach, Export, Share PNG
    await page.goto('/insights');
    await expect(page.getByText('Trợ lý Oruva AI')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Chia sẻ thành tích' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tải JSON', exact: true })).toBeVisible();

    // 5. Cài đặt, Hồ sơ & Đăng xuất / Đăng nhập lại
    await page.goto('/settings');
    await page.getByRole('button', { name: /Tối/ }).first().click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'Hồ sơ cá nhân' })).toBeVisible();
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel('Email').fill(uniqueEmail);
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Giới hạn cà phê E2E', { exact: true })).toBeVisible();
  });
});
