import { BusinessModelId, BusinessModelMeta } from '../types/fnb';

// Danh mục 10 mô hình F&B chuyên sâu (tách rõ Buffet Tự Chọn lớn, Buffet Viên Chiên 69K-79K xuất bịch và Lẩu/Nướng Set & Combo)
export const BUSINESS_MODELS: BusinessModelMeta[] = [
  {
    id: 'buffet',
    name: 'Buffet Tự Chọn (Bán theo vé)',
    shortName: 'Buffet Tự Chọn',
    emoji: '🦞',
    workflow: 'table_buffet',
    costingMethod: 'PERIODIC_PAX',
    costingBadge: 'Chốt cân cuối ca (Đầu + Nhập − Cuối) + Phân bổ Rổ Hạng Vé',
    costingSummary:
      'Bán vé giá cố định ăn không giới hạn (199K / 289K / 399K). Không trừ kho từng đĩa khách gọi; cuối ca chỉ cân 6–10 nhóm thịt/hải sản chính rồi phân bổ chính xác theo 3 rổ hạng vé để biết ngay vé nào lãi nhiều, vé nào sát vốn.',
    benchmarkMin: 32,
    benchmarkMax: 38,
    targetFoodCost: 35,
    tagline: 'Bán vé 3 hạng (Tiêu Chuẩn / Hải Sản / VIP), khóa món theo hạng vé & tính lãi thực tế chốt ca 5 phút',
    keyLeakagePoints: [
      'Khách mua vé rẻ nhưng gọi nhầm hoặc nhân viên mang ra món hải sản/bò của vé cao.',
      'Chủ quán chỉ nhìn tổng doanh thu mà không biết hạng vé 289K hay 399K mới là vé đang lỗ.',
      'Hải sản, bò Wagyu rã đông mất nước hoặc khách bỏ thừa nhiều trên quầy line.',
    ],
    expertAdvice:
      'Áp dụng chế độ Chốt Ca 5 Phút: chỉ cân nhóm đắt tiền (bò Mỹ, tôm, mực, Wagyu, cá hồi), còn rau nấm/nước lẩu tính khoán theo khách quy đổi. Luôn khóa món hạng cao trên menu QR để tránh thất thoát.',
    recommendedFeatures: ['Phân hạng vé 199K / 289K / 399K', 'Khóa món 0đ theo vé & mời nâng vé QR', 'Tính lãi thực từng hạng vé bằng 3 rổ chi phí'],
    accentColor: '#C93B3B',
  },
  {
    id: 'buffet_skewer',
    name: 'Buffet Viên Chiên / Lẩu Viên (69K–79K)',
    shortName: 'Buffet Viên Chiên',
    emoji: '🍡',
    isTrendingSuggestion: true,
    workflow: 'table_buffet',
    costingMethod: 'PERIODIC_PAX',
    costingBadge: 'Quét xuất bịch tủ đông ra quầy = Tính vốn ngay + Kiểm tồn nguyên bịch',
    costingSummary:
      'Tối ưu cho quán buffet nhỏ nhiều món lẻ (viên chiên 69K, thêm lẩu viên +10K = 79K). Chỉ quét mã mỗi khi rút bịch nguyên từ tủ đông ra quầy — máy tự trừ kho và tính ngay vào chi phí ngày. Hàng dư trên khay chuyển sang mai bán tiếp, không cần cân 100 khay lẻ!',
    benchmarkMin: 34,
    benchmarkMax: 42,
    targetFoodCost: 37,
    tagline: 'Vé viên chiên 69K + nâng cấp lẩu viên 79K (+10K) — quét xuất bịch nhanh gọn, không cần cân lẻ cuối ngày',
    keyLeakagePoints: [
      'Nhân viên xé bịch mới châm ra khay nhưng quên quét mã xuất quầy → lãi ảo trên báo cáo.',
      'Bán vé nâng cấp +10K ăn lẩu viên nhưng không tách rổ chi phí → không biết +10K có đủ bù cốt lẩu & viên thả.',
      'Hàng nguyên bịch trong tủ đông bị thất thoát nếu không kiểm tồn định kỳ mỗi tuần.',
    ],
    expertAdvice:
      'Dán mã QR/barcode lên cửa tủ đông hoặc từng thùng hàng. Cứ xé 1 bịch bỏ ra quầy là quét "Xuất quầy" 1 giây. Hàng dư cuối ngày để hôm sau bán tiếp sẽ tự cân bằng chính xác theo chu kỳ 3–7 ngày.',
    recommendedFeatures: ['Quét xuất bịch tủ đông = Tính chi phí ngày', 'Đo lãi/lỗ khoản nâng vé +10K lẩu viên', 'Kiểm tồn chỉ đếm bịch nguyên trong tủ đông'],
    accentColor: '#D95D39',
  },
  {
    id: 'set_combo',
    name: 'Lẩu / Nướng Set & Combo',
    shortName: 'Set & Combo',
    emoji: '🍱',
    workflow: 'table_service',
    costingMethod: 'MAC',
    costingBadge: 'BOM theo Set/Suất cố định + Yield % + MAC',
    costingSummary:
      'Khách gọi theo suất/set định lượng cố định (VD: Set Nướng 199K/người, Set Hải Sản 269K/người). Hệ thống trừ kho chính xác từng đĩa thịt theo BOM có tính hao hụt sơ chế (Yield %) và giá vốn MAC.',
    benchmarkMin: 30,
    benchmarkMax: 35,
    targetFoodCost: 32,
    tagline: 'Bán theo set/combo cố định đầu người — kiểm soát chặt định lượng từng đĩa thịt và đồ ăn kèm',
    keyLeakagePoints: [
      'Khác với Buffet tự chọn, bếp bày thừa thịt so với định mức của Set là mất ngay 5–8% lợi nhuận.',
      'Không trừ hao hụt lọc mỡ/gân (Yield %) khi tính giá vốn Set thịt bò/sườn heo.',
      'Khách gọi thêm đĩa lẻ hoặc nước uống nhưng không tách riêng khỏi doanh thu Set.',
    ],
    expertAdvice:
      'Chia sẵn khay/đĩa đúng định lượng của từng Set trước giờ mở bán để bếp ra món nhanh và hạn chế tối đa hao hụt.',
    recommendedFeatures: ['Định lượng BOM chuẩn cho từng Set', 'Quản lý bàn có đồng hồ & gọi thêm món lẻ', 'Tự động tính hao hụt sơ chế (Yield %)'],
    accentColor: '#B84A39',
  },
  {
    id: 'hotpot_bbq',
    name: 'Quán Lẩu & Nướng (Gọi món)',
    shortName: 'Lẩu & Nướng',
    emoji: '🍲',
    workflow: 'table_service',
    costingMethod: 'MAC',
    costingBadge: 'BOM định lượng + Hao hụt sơ chế (Yield) + MAC',
    costingSummary:
      'Mỗi đĩa thịt/nồi lẩu gắn công thức (BOM) cố định và tỷ lệ thu hồi sau sơ chế (Yield %). Giá vốn cập nhật tự động theo Bình quân gia quyền di động (MAC).',
    benchmarkMin: 30,
    benchmarkMax: 35,
    targetFoodCost: 32,
    tagline: 'Sơ đồ bàn linh hoạt, lưu món đang ăn, kiểm soát hao hụt cắt thái thịt tươi',
    keyLeakagePoints: [
      'Thịt bò/heo cắt vụn hao 8–15% nhưng chỉ nhập giá mua thô mà quên tính Yield.',
      'Nước lẩu cốt và sốt chấm hao theo nồi nhưng bếp múc bằng cảm tính.',
      'Giá thịt biến động mạnh theo tuần làm báo cáo lãi sai nếu không cập nhật MAC.',
    ],
    expertAdvice:
      'Luôn cân thử 10kg thịt thô trước và sau khi lọc mỡ/gân để điền đúng tỷ lệ Yield %. Dùng muôi định lượng chuẩn cho nước lẩu và sốt ướp.',
    recommendedFeatures: ['Lưu đơn vào bàn đang phục vụ', 'Tự động tính lượng thịt thô cần trừ', 'Cập nhật giá nhập MAC trực quan'],
    accentColor: '#D95D39',
  },
  {
    id: 'milk_tea',
    name: 'Tiệm Trà Sữa',
    shortName: 'Trà Sữa',
    emoji: '🧋',
    workflow: 'counter_custom',
    costingMethod: 'FIFO',
    costingBadge: 'BOM Size/Topping + Bao bì + FIFO hạn dùng',
    costingSummary:
      'Trừ kho tự động theo hệ số Size (M = 1x, L = 1.35x), lượng topping, và cộng đúng ly/nắp/ống hút khi bán mang đi. Theo dõi hạn dùng mẻ trà/sữa theo FIFO.',
    benchmarkMin: 22,
    benchmarkMax: 28,
    targetFoodCost: 25,
    tagline: 'Chọn nhanh Size, đường/đá, topping — tự động trừ bao bì và in số thứ tự pha chế',
    keyLeakagePoints: [
      'Pha chế rót sữa đặc/syrup quá tay (+10ml/ly là mất 3–4% lợi nhuận tháng).',
      'Trân châu, pudding nấu quá nhiều cuối ngày phải đổ bỏ mà không ghi nhận hủy hàng.',
      'Quên tính chi phí ly nhựa, màng ép, ống hút, túi chữ T vào giá vốn.',
    ],
    expertAdvice:
      'Đầu tư jigger đong chuẩn và tách riêng mục Bao bì mang đi. Đặt giá trên app giao hàng theo công thức Giá quán ÷ (1 - % phí sàn).',
    recommendedFeatures: ['Tùy biến Size, Đường/Đá, Topping 1 chạm', 'In số thứ tự quầy (Queue)', 'Tự cộng bao bì khi mang đi / giao app'],
    accentColor: '#8B5A2B',
  },
  {
    id: 'coffee',
    name: 'Tiệm Cafe',
    shortName: 'Tiệm Cafe',
    emoji: '☕',
    workflow: 'table_and_counter',
    costingMethod: 'FIFO',
    costingBadge: 'BOM theo Shot/ml + Trừ trực tiếp bánh + FIFO',
    costingSummary:
      'Quản lý hạt cafe theo gram/shot, sữa tươi theo ml (theo dõi hạn dùng ngắn ngày bằng FIFO), còn bánh ngọt/đồ đóng chai trừ trực tiếp từng cái.',
    benchmarkMin: 20,
    benchmarkMax: 26,
    targetFoodCost: 22,
    tagline: 'Vừa phục vụ tại bàn vừa bán mang đi nhanh, kiểm soát hạn dùng sữa tươi & bánh',
    keyLeakagePoints: [
      'Hao hụt chỉnh cối xay espresso mỗi sáng và test máy (thường 5–8% lượng hạt).',
      'Sữa tươi mở nắp quá hạn hoặc bánh lạnh hết date không ghi nhận spoilage.',
      'Pha nhầm đơn hoặc tặng khách quen không bấm đơn 0đ trên máy.',
    ],
    expertAdvice:
      'Bật cảnh báo hết hạn trước 3 ngày trong mục Kho để ưu tiên chạy khuyến mãi cho bánh ngọt và sữa thanh trùng.',
    recommendedFeatures: ['Chế độ bán song song Tại bàn & Mang đi', 'Cảnh báo cận hạn dùng FIFO', 'Biểu đồ món sinh lời cao (Menu Engineering)'],
    accentColor: '#5C4033',
  },
  {
    id: 'snacks',
    name: 'Quán Ăn Vặt',
    shortName: 'Ăn Vặt',
    emoji: '🍢',
    workflow: 'quick_counter',
    costingMethod: 'BATCH_BOM',
    costingBadge: 'Phân loại ABC (BOM món chính + % gia vị/dầu)',
    costingSummary:
      'Không cần cân từng gram tương ớt hay giọt dầu chiên. Áp dụng BOM cho nguyên liệu đắt (cá viên, phô mai, gà), còn gia vị/dầu chiên phân bổ tự động 4–6% giá bán.',
    benchmarkMin: 28,
    benchmarkMax: 35,
    targetFoodCost: 30,
    tagline: 'Order siêu tốc cho menu nhiều món nhỏ, bán theo combo tiết kiệm thời gian kiểm kho',
    keyLeakagePoints: [
      'Quá nhiều món lặt vặt khiến chủ quán nản khi phải cân đếm 100 loại gia vị.',
      'Dầu chiên thay thường xuyên nhưng không tính vào giá vốn món chiên.',
      'Giá bán thấp (15k–35k) dễ lỗ nặng nếu chạy giảm giá sâu trên app.',
    ],
    expertAdvice:
      'Chỉ quản lý tồn kho chặt nhóm A (nguyên liệu chiếm 70% tiền nhập hàng). Dùng combo 2–3 món kèm nước giải khát để đẩy giá trị đơn trung bình.',
    recommendedFeatures: ['Gọi món nhanh 1 chạm', 'Tự cộng % phụ phí dầu chiên & sốt chấm', 'Phân tích lãi gộp từng món vặt'],
    accentColor: '#D98A16',
  },
  {
    id: 'take_away',
    name: 'Take Away / Bán Mang Đi',
    shortName: 'Take Away',
    emoji: '🥡',
    workflow: 'express_queue',
    costingMethod: 'MAC',
    costingBadge: 'BOM nhanh + 100% Bao bì bắt buộc + MAC',
    costingSummary:
      '100% đơn hàng đều tự động trừ trọn bộ hộp, ly, nắp, túi, thìa/đũa vào giá vốn. Tối ưu thao tác bấm đơn và in số chờ trong vòng 5 giây giờ cao điểm.',
    benchmarkMin: 25,
    benchmarkMax: 32,
    targetFoodCost: 28,
    tagline: 'Tốc độ thu ngân tối đa, thanh toán VietQR 1 chạm và kiểm soát chặt chi phí bao bì',
    keyLeakagePoints: [
      'Bao bì (hộp giấy, túi kraft, muỗng gỗ) chiếm tới 6–10% doanh thu nhưng hay bị bỏ quên.',
      'Hết hàng giờ cao điểm sáng/trưa do không có ngưỡng cảnh báo tồn kho tối thiểu.',
      'Thất thoát tiền mặt giờ đông khách khi không có hóa đơn/số thứ tự đối chiếu.',
    ],
    expertAdvice:
      'Bật mã VietQR động đúng số tiền để giảm tối đa thời gian thối tiền mặt giờ cao điểm và chống gian lận bill giả.',
    recommendedFeatures: ['Số thứ tự nhận hàng (Queue #)', 'Tự trừ 100% bao bì mang đi', 'Thanh toán VietQR đúng số tiền'],
    accentColor: '#1F7A5A',
  },
  {
    id: 'rice_noodle',
    name: 'Cơm / Bún / Phở (Đề xuất)',
    shortName: 'Cơm / Bún / Phở',
    emoji: '🍜',
    isTrendingSuggestion: true,
    workflow: 'table_and_counter',
    costingMethod: 'BATCH_BOM',
    costingBadge: 'Định mức mẻ nước dùng (Batch) + BOM thịt',
    costingSummary:
      'Tính giá vốn 1 nồi nước dùng/mẻ sốt rồi chia đều số tô bán ra. Nguyên liệu chính (thịt bò, gà, chả) trừ theo gram từng tô và chốt nhanh cuối ngày.',
    benchmarkMin: 33,
    benchmarkMax: 40,
    targetFoodCost: 36,
    tagline: 'Mô hình thịnh hành quanh năm — kiểm soát chính xác nồi nước dùng và định lượng thịt',
    keyLeakagePoints: [
      'Bán đông khách nhưng cuối tháng không thấy tiền vì thịt bốc tay không đồng đều.',
      'Nồi nước dùng dư cuối ngày hoặc bún/cơm nấu thừa bị chua phải đổ bỏ.',
      'Chưa tách rõ định lượng tô Thường / tô Đặc biệt / thêm topping thịt.',
    ],
    expertAdvice:
      'Dùng cân điện tử chia sẵn túi/khay thịt cho mỗi tô vào buổi sáng trước giờ mở cửa để giảm 90% thất thoát và ra món siêu nhanh.',
    recommendedFeatures: ['Sơ đồ bàn + bán mang về song song', 'Quản lý định lượng tô Thường/Đặc biệt', 'Cảnh báo Food Cost vượt 40%'],
    accentColor: '#A14A32',
  },
  {
    id: 'cloud_kitchen',
    name: 'Bếp Online / Cloud Kitchen (Đề xuất)',
    shortName: 'Cloud Kitchen',
    emoji: '🛵',
    isTrendingSuggestion: true,
    workflow: 'delivery_channels',
    costingMethod: 'MAC',
    costingBadge: 'BOM + Bao bì giao xa + Lãi ròng sau phí sàn',
    costingSummary:
      'Tính lợi nhuận đóng góp THỰC (Net Contribution) sau khi trừ cùng lúc: Giá vốn món + Bao bì chống tràn + Chiết khấu sàn giao hàng (20–30%).',
    benchmarkMin: 25,
    benchmarkMax: 30,
    targetFoodCost: 27,
    tagline: 'Xu hướng tiết kiệm mặt bằng — tách bạch doanh thu & lãi ròng GrabFood, ShopeeFood, BeFood',
    keyLeakagePoints: [
      'Chủ quán nhìn doanh thu app tăng vọt nhưng thực tế lỗ vì phí sàn + khuyến mãi chiếm 35–45%.',
      'Chi phí hộp giữ nhiệt, băng keo niêm phong, túi giữ đá cao hơn bán tại chỗ gấp đôi.',
      'Đặt chung 1 mức giá cho cả quán và app giao hàng.',
    ],
    expertAdvice:
      'Tuyệt đối không dùng chung giá bán tại chỗ cho app. Dùng ngay công cụ Trợ lý định giá trong mục Thực đơn để tính giá niêm yết trên từng sàn.',
    recommendedFeatures: ['Chọn kênh bán GrabFood/ShopeeFood/BeFood', 'Hiển thị lãi ròng sau phí sàn ngay trên giỏ hàng', 'Trợ lý định giá chống lỗ trên app'],
    accentColor: '#00875A',
  },
];

export const BUSINESS_MODEL_MAP: Record<BusinessModelId, BusinessModelMeta> = BUSINESS_MODELS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BusinessModelId, BusinessModelMeta>
);
